from calendar import monthrange
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from app.models import (
    Employee,
    FiscalYearConfiguration,
    FundBasis,
    PayrollLineType,
    Reimbursement,
    SalaryAdvance,
    TaxSlab,
)


CENT = Decimal("0.01")
ZERO = Decimal("0.00")
TWELVE = Decimal("12")


def money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def _period_start(period: str) -> date:
    year, month = (int(part) for part in period.split("-"))
    return date(year, month, 1)


@dataclass(frozen=True)
class OvertimeDetails:
    hours: Decimal
    hourly_rate: Decimal
    multiplier: Decimal


@dataclass(frozen=True)
class PayrollLine:
    line_type: PayrollLineType
    name: str
    amount: Decimal
    taxable: bool


@dataclass(frozen=True)
class AdvanceRepaymentPlan:
    advance_id: int
    amount: Decimal
    outstanding_balance: Decimal


@dataclass(frozen=True)
class PayrollCalculation:
    earnings: list[PayrollLine]
    deductions: list[PayrollLine]
    overtime: OvertimeDetails | None
    reimbursement_ids: list[int]
    advance_repayments: list[AdvanceRepaymentPlan]
    gross_earnings: Decimal
    taxable_income: Decimal
    employee_ssf: Decimal
    employer_ssf: Decimal
    income_tax: Decimal
    security_fund: Decimal
    advance_repayment: Decimal
    secret_salary: Decimal
    net_pay: Decimal


def calculate_progressive_annual_tax(
    annual_taxable_income: Decimal,
    tax_slabs: list[TaxSlab],
) -> Decimal:
    if annual_taxable_income < 0:
        raise ValueError("Annual taxable income cannot be negative")
    if not tax_slabs:
        raise ValueError("Fiscal-year tax configuration has no tax slabs")

    ordered_slabs = sorted(tax_slabs, key=lambda slab: slab.bracket_order)
    if [slab.bracket_order for slab in ordered_slabs] != list(
        range(1, len(ordered_slabs) + 1)
    ):
        raise ValueError("Tax slab order must be consecutive and start at 1")
    if any(slab.upper_limit is None for slab in ordered_slabs[:-1]):
        raise ValueError("Only the final tax slab may have no upper limit")
    if ordered_slabs[-1].upper_limit is not None:
        raise ValueError("The final tax slab must have no upper limit")

    previous_limit = ZERO
    remaining_income = annual_taxable_income
    tax = ZERO
    for slab in ordered_slabs:
        if slab.upper_limit is None:
            bracket_income = remaining_income
        else:
            width = slab.upper_limit - previous_limit
            if width <= 0:
                raise ValueError("Tax slab limits must increase strictly")
            bracket_income = min(remaining_income, width)

        if bracket_income > 0:
            tax += bracket_income * slab.rate
            remaining_income -= bracket_income

        if slab.upper_limit is None or remaining_income <= 0:
            break
        previous_limit = slab.upper_limit

    if remaining_income > 0:
        raise ValueError("Tax slabs do not cover the annual taxable income")
    return money(tax)


def _is_reimbursement_due(reimbursement: Reimbursement, period: str) -> bool:
    if not reimbursement.active or reimbursement.start_period > period:
        return False
    if reimbursement.end_period is not None and reimbursement.end_period < period:
        return False
    if reimbursement.frequency.value == "one_time":
        return reimbursement.start_period == period and reimbursement.paid_period is None
    return True


def _calculate_advance_repayments(
    advances: list[SalaryAdvance],
    available_pay: Decimal,
    period: str,
) -> list[AdvanceRepaymentPlan]:
    remaining_pay = max(available_pay, ZERO)
    period_start = _period_start(period)
    plans: list[AdvanceRepaymentPlan] = []
    for advance in sorted(advances, key=lambda item: (item.issued_on, item.id)):
        if (
            not advance.active
            or advance.issued_on >= period_start
            or advance.outstanding_balance <= 0
            or remaining_pay <= 0
        ):
            continue

        due = min(advance.monthly_repayment, advance.outstanding_balance)
        amount = money(min(due, remaining_pay))
        if amount <= 0:
            continue

        balance = money(advance.outstanding_balance - amount)
        plans.append(
            AdvanceRepaymentPlan(
                advance_id=advance.id,
                amount=amount,
                outstanding_balance=balance,
            )
        )
        remaining_pay = money(remaining_pay - amount)
    return plans


def calculate_employee_payroll(
    employee: Employee,
    period: str,
    configuration: FiscalYearConfiguration,
    overtime: OvertimeDetails | None = None,
) -> PayrollCalculation:
    period_start = _period_start(period)
    year, month = period_start.year, period_start.month
    period_end = date(year, month, monthrange(year, month)[1])
    if employee.joining_date > period_end:
        raise ValueError("Employee has not joined by the end of the payroll period")

    eligible_start = max(employee.joining_date, period_start)
    eligible_days = (period_end - eligible_start).days + 1
    employment_fraction = Decimal(eligible_days) / Decimal(period_end.day)
    period_basic_pay = money(employee.basic_pay * employment_fraction)

    earnings: list[PayrollLine] = [
        PayrollLine(
            line_type=PayrollLineType.EARNING,
            name="Basic Pay",
            amount=period_basic_pay,
            taxable=True,
        )
    ]

    for allowance in employee.allowances:
        if allowance.active:
            earnings.append(
                PayrollLine(
                    line_type=PayrollLineType.EARNING,
                    name=allowance.name,
                    amount=money(allowance.amount * employment_fraction),
                    taxable=allowance.taxable,
                )
            )

    overtime_amount = ZERO
    if overtime is not None:
        overtime_amount = money(overtime.hours * overtime.hourly_rate * overtime.multiplier)
        earnings.append(
            PayrollLine(
                line_type=PayrollLineType.EARNING,
                name="Overtime",
                amount=overtime_amount,
                taxable=True,
            )
        )

    reimbursement_ids: list[int] = []
    one_time_taxable_income = ZERO
    due_reimbursements = [
        reimbursement
        for reimbursement in employee.reimbursements
        if _is_reimbursement_due(reimbursement, period)
    ]
    for reimbursement in due_reimbursements:
        earnings.append(
            PayrollLine(
                line_type=PayrollLineType.EARNING,
                name=reimbursement.name,
                amount=money(reimbursement.amount),
                taxable=reimbursement.taxable,
            )
        )
        if reimbursement.frequency.value == "one_time":
            reimbursement_ids.append(reimbursement.id)
            if reimbursement.taxable:
                one_time_taxable_income += money(reimbursement.amount)

    gross_earnings = money(sum((line.amount for line in earnings), ZERO))
    recurring_monthly_taxable_income = money(
        employee.basic_pay
        + sum(
            (
                allowance.amount
                for allowance in employee.allowances
                if allowance.active and allowance.taxable
            ),
            ZERO,
        )
        + sum(
            (
                reimbursement.amount
                for reimbursement in due_reimbursements
                if reimbursement.frequency.value == "recurring"
                and reimbursement.taxable
            ),
            ZERO,
        )
    )

    is_ssf_registered = employee.employment_type.value == "ssf"
    employee_ssf = (
        money(period_basic_pay * configuration.employee_ssf_rate)
        if is_ssf_registered
        else ZERO
    )
    employer_ssf = (
        money(period_basic_pay * configuration.employer_ssf_rate)
        if is_ssf_registered
        else ZERO
    )

    annual_ssf_exemption = ZERO
    if is_ssf_registered:
        annual_ssf_exemption = money(
            employee.basic_pay * configuration.employee_ssf_rate
        ) * TWELVE
        if configuration.ssf_tax_exemption_cap is not None:
            annual_ssf_exemption = min(
                annual_ssf_exemption,
                configuration.ssf_tax_exemption_cap,
            )

    recurring_annual_taxable_income = max(
        recurring_monthly_taxable_income * TWELVE - annual_ssf_exemption,
        ZERO,
    )
    period_taxable_extras = one_time_taxable_income + overtime_amount
    annual_taxable_income = max(
        recurring_annual_taxable_income + period_taxable_extras,
        ZERO,
    )
    taxable_income = money(annual_taxable_income / TWELVE)
    recurring_annual_tax = calculate_progressive_annual_tax(
        recurring_annual_taxable_income,
        configuration.tax_slabs,
    )
    annual_tax = calculate_progressive_annual_tax(
        annual_taxable_income,
        configuration.tax_slabs,
    )
    income_tax = money(
        recurring_annual_tax / TWELVE + annual_tax - recurring_annual_tax
    )

    fund_basis = (
        period_basic_pay
        if configuration.security_fund_basis == FundBasis.BASIC
        else gross_earnings
    )
    security_fund = money(fund_basis * configuration.security_fund_rate)

    deductions = [
        PayrollLine(
            line_type=PayrollLineType.DEDUCTION,
            name="Income tax (TDS)",
            amount=income_tax,
            taxable=False,
        ),
        PayrollLine(
            line_type=PayrollLineType.DEDUCTION,
            name="In-house Security Fund",
            amount=security_fund,
            taxable=False,
        ),
    ]
    if is_ssf_registered:
        deductions.insert(
            0,
            PayrollLine(
                line_type=PayrollLineType.DEDUCTION,
                name="Employee SSF contribution",
                amount=employee_ssf,
                taxable=False,
            ),
        )

    available_for_advances = money(
        gross_earnings - employee_ssf - income_tax - security_fund
    )
    if available_for_advances < 0:
        raise ValueError("Configured deductions exceed gross earnings")

    advance_repayment_plans = _calculate_advance_repayments(
        employee.advances,
        available_for_advances,
        period,
    )
    advance_repayment = money(
        sum((plan.amount for plan in advance_repayment_plans), ZERO)
    )
    for plan in advance_repayment_plans:
        deductions.append(
            PayrollLine(
                line_type=PayrollLineType.DEDUCTION,
                name=f"Salary advance repayment #{plan.advance_id}",
                amount=plan.amount,
                taxable=False,
            )
        )

    net_pay = money(gross_earnings - sum((line.amount for line in deductions), ZERO))
    if net_pay < 0:
        raise ValueError("Payroll deductions cannot exceed gross earnings")

    secret_salary = money(employee.secret_salary * employment_fraction)

    return PayrollCalculation(
        earnings=earnings,
        deductions=deductions,
        overtime=overtime,
        reimbursement_ids=reimbursement_ids,
        advance_repayments=advance_repayment_plans,
        gross_earnings=gross_earnings,
        taxable_income=taxable_income,
        employee_ssf=employee_ssf,
        employer_ssf=employer_ssf,
        income_tax=income_tax,
        security_fund=security_fund,
        advance_repayment=advance_repayment,
        secret_salary=secret_salary,
        net_pay=net_pay,
    )
