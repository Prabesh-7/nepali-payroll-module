from calendar import monthrange
from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.engine.calculator import (
    OvertimeDetails,
    calculate_employee_payroll,
    money,
)
from app.models import (
    AdvanceRepayment,
    Employee,
    EmploymentType,
    FiscalYearConfiguration,
    OvertimeEntry,
    PayrollLineType,
    PayrollRun,
    PayrollScope,
    PayrollSlip,
    PayrollSlipLine,
    ReimbursementFrequency,
)
from app.schemas.payroll import PayrollRunCreate


ZERO = Decimal("0.00")


class PayrollError(Exception):
    pass


class PayrollNotFoundError(PayrollError):
    pass


class PayrollConflictError(PayrollError):
    pass


class PayrollInputError(PayrollError):
    pass


def create_payroll_run(db: Session, payload: PayrollRunCreate) -> PayrollRun:
    period_year, period_month = (int(part) for part in payload.period.split("-"))
    period_end = date(
        period_year,
        period_month,
        monthrange(period_year, period_month)[1],
    )

    configuration = db.scalar(
        select(FiscalYearConfiguration)
        .options(selectinload(FiscalYearConfiguration.tax_slabs))
        .where(FiscalYearConfiguration.fiscal_year == payload.fiscal_year)
    )
    if configuration is None:
        raise PayrollNotFoundError("Fiscal-year configuration not found")
    if not configuration.tax_slabs:
        raise PayrollInputError("Fiscal-year configuration has no tax slabs")

    existing_run = db.scalar(
        select(PayrollRun).where(
            PayrollRun.period == payload.period,
            PayrollRun.scope == payload.scope,
        )
    )
    if existing_run is not None:
        raise PayrollConflictError(
            f"A {payload.scope.value} payroll run already exists for {payload.period}"
        )

    statement = select(Employee).options(
        selectinload(Employee.allowances),
        selectinload(Employee.advances),
        selectinload(Employee.reimbursements),
    ).where(
        Employee.is_active.is_(True),
        Employee.joining_date <= period_end,
    )
    if payload.scope == PayrollScope.SSF:
        statement = statement.where(Employee.employment_type == EmploymentType.SSF)
    elif payload.scope == PayrollScope.NON_SSF:
        statement = statement.where(Employee.employment_type == EmploymentType.NON_SSF)
    employees = db.scalars(statement.order_by(Employee.employee_code)).all()
    if not employees:
        raise PayrollInputError("No active employees match the payroll scope")

    employee_ids = {employee.id for employee in employees}
    overtime_inputs = {entry.employee_id: entry for entry in payload.overtime}
    unknown_overtime_ids = set(overtime_inputs) - employee_ids
    if unknown_overtime_ids:
        unknown_ids = ", ".join(str(employee_id) for employee_id in sorted(unknown_overtime_ids))
        raise PayrollInputError(
            f"Overtime references employees outside the active payroll scope: {unknown_ids}"
        )

    existing_slip = db.scalar(
        select(PayrollSlip.id)
        .where(
            PayrollSlip.period == payload.period,
            PayrollSlip.employee_id.in_(employee_ids),
        )
        .limit(1)
    )
    if existing_slip is not None:
        raise PayrollConflictError(
            f"One or more employees already have a payroll slip for {payload.period}"
        )

    run = PayrollRun(
        period=payload.period,
        fiscal_year=payload.fiscal_year,
        scope=payload.scope,
    )
    db.add(run)
    db.flush()

    for employee in employees:
        overtime_input = overtime_inputs.get(employee.id)
        overtime = (
            OvertimeDetails(
                hours=overtime_input.hours,
                hourly_rate=overtime_input.hourly_rate,
                multiplier=overtime_input.multiplier,
            )
            if overtime_input is not None
            else None
        )
        try:
            calculation = calculate_employee_payroll(
                employee,
                payload.period,
                configuration,
                overtime,
            )
        except ValueError as error:
            raise PayrollInputError(str(error)) from error

        slip = PayrollSlip(
            run_id=run.id,
            employee_id=employee.id,
            employee_code_snapshot=employee.employee_code,
            employee_name_snapshot=employee.name,
            department_snapshot=employee.department,
            designation_snapshot=employee.designation,
            employment_type_snapshot=employee.employment_type,
            bank_name_snapshot=employee.bank_name,
            bank_account_name_snapshot=employee.bank_account_name,
            bank_account_number_snapshot=employee.bank_account_number,
            period=payload.period,
            fiscal_year=payload.fiscal_year,
            gross_earnings=calculation.gross_earnings,
            taxable_income=calculation.taxable_income,
            employee_ssf=calculation.employee_ssf,
            employer_ssf=calculation.employer_ssf,
            income_tax=calculation.income_tax,
            security_fund=calculation.security_fund,
            advance_repayment=calculation.advance_repayment,
            net_pay=calculation.net_pay,
            secret_salary=calculation.secret_salary,
        )
        slip.lines = [
            PayrollSlipLine(
                line_type=line.line_type,
                name=line.name,
                amount=line.amount,
                taxable=line.taxable,
            )
            for line in calculation.earnings + calculation.deductions
        ]
        if calculation.overtime is not None:
            slip.overtime = OvertimeEntry(
                hours=calculation.overtime.hours,
                hourly_rate=calculation.overtime.hourly_rate,
                multiplier=calculation.overtime.multiplier,
            )

        advances_by_id = {advance.id: advance for advance in employee.advances}
        for repayment in calculation.advance_repayments:
            advance = advances_by_id[repayment.advance_id]
            advance.outstanding_balance = repayment.outstanding_balance
            if repayment.outstanding_balance == ZERO:
                advance.active = False
            slip.advance_repayments.append(
                AdvanceRepayment(
                    advance_id=advance.id,
                    amount=repayment.amount,
                )
            )

        reimbursements_by_id = {
            reimbursement.id: reimbursement
            for reimbursement in employee.reimbursements
        }
        for reimbursement_id in calculation.reimbursement_ids:
            reimbursement = reimbursements_by_id[reimbursement_id]
            if reimbursement.frequency == ReimbursementFrequency.ONE_TIME:
                reimbursement.paid_period = payload.period

        run.slips.append(slip)

    db.flush()
    return run


def payroll_slip_payload(slip: PayrollSlip) -> dict:
    return {
        "id": slip.id,
        "employee_id": slip.employee_id,
        "period": slip.period,
        "fiscal_year": slip.fiscal_year,
        "employee": {
            "employee_code": slip.employee_code_snapshot,
            "name": slip.employee_name_snapshot,
            "department": slip.department_snapshot,
            "designation": slip.designation_snapshot,
            "employment_type": slip.employment_type_snapshot,
            "bank_name": slip.bank_name_snapshot,
            "bank_account_name": slip.bank_account_name_snapshot,
            "bank_account_number": slip.bank_account_number_snapshot,
        },
        "earnings": [
            line for line in slip.lines if line.line_type == PayrollLineType.EARNING
        ],
        "deductions": [
            line for line in slip.lines if line.line_type == PayrollLineType.DEDUCTION
        ],
        "overtime": slip.overtime,
        "gross_earnings": slip.gross_earnings,
        "taxable_income": slip.taxable_income,
        "employee_ssf": slip.employee_ssf,
        "income_tax": slip.income_tax,
        "security_fund": slip.security_fund,
        "advance_repayment": slip.advance_repayment,
        "net_pay": slip.net_pay,
        "employer_ssf": slip.employer_ssf,
        "secret_salary": slip.secret_salary,
    }


def payroll_cost_report_payload(run: PayrollRun) -> dict:
    employees = []
    total_employer_cost = ZERO
    for slip in sorted(run.slips, key=lambda item: item.employee_code_snapshot):
        employee_cost = money(
            slip.gross_earnings + slip.employer_ssf + slip.secret_salary
        )
        total_employer_cost += employee_cost
        employees.append(
            {
                "employee_id": slip.employee_id,
                "employee_code": slip.employee_code_snapshot,
                "name": slip.employee_name_snapshot,
                "secret_salary": slip.secret_salary,
                "employer_ssf": slip.employer_ssf,
                "total_employer_cost": employee_cost,
            }
        )

    return {
        "run_id": run.id,
        "period": run.period,
        "fiscal_year": run.fiscal_year,
        "scope": run.scope,
        "employees": employees,
        "total_employer_cost": money(total_employer_cost),
    }
