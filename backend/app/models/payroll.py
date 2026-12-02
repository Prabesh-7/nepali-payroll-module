from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import EmploymentType, PayrollLineType, PayrollRunStatus, PayrollScope


def enum_values(enum_class: type[PayrollLineType] | type[PayrollRunStatus] | type[PayrollScope]) -> list[str]:
    return [member.value for member in enum_class]


class PayrollRun(Base):
    __tablename__ = "payroll_runs"
    __table_args__ = (
        UniqueConstraint("period", "scope", name="uq_payroll_run_period_scope"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    period: Mapped[str] = mapped_column(String(7), index=True)
    fiscal_year: Mapped[str] = mapped_column(
        ForeignKey("fiscal_year_configurations.fiscal_year")
    )
    scope: Mapped[PayrollScope] = mapped_column(
        Enum(
            PayrollScope,
            native_enum=False,
            create_constraint=True,
            values_callable=enum_values,
            validate_strings=True,
        )
    )
    status: Mapped[PayrollRunStatus] = mapped_column(
        Enum(
            PayrollRunStatus,
            native_enum=False,
            create_constraint=True,
            values_callable=enum_values,
            validate_strings=True,
        ),
        default=PayrollRunStatus.COMPLETED,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    fiscal_configuration: Mapped["FiscalYearConfiguration"] = relationship()
    slips: Mapped[list["PayrollSlip"]] = relationship(back_populates="run")


class PayrollSlip(Base):
    __tablename__ = "payroll_slips"
    __table_args__ = (
        UniqueConstraint("employee_id", "period", name="uq_payroll_slip_employee_period"),
        CheckConstraint("gross_earnings >= 0", name="ck_payroll_gross_nonnegative"),
        CheckConstraint("taxable_income >= 0", name="ck_payroll_taxable_nonnegative"),
        CheckConstraint("employee_ssf >= 0", name="ck_payroll_employee_ssf_nonnegative"),
        CheckConstraint("employer_ssf >= 0", name="ck_payroll_employer_ssf_nonnegative"),
        CheckConstraint("income_tax >= 0", name="ck_payroll_tax_nonnegative"),
        CheckConstraint("security_fund >= 0", name="ck_payroll_security_fund_nonnegative"),
        CheckConstraint("advance_repayment >= 0", name="ck_payroll_advance_repayment_nonnegative"),
        CheckConstraint("secret_salary >= 0", name="ck_payroll_secret_salary_nonnegative"),
        CheckConstraint("net_pay >= 0", name="ck_payroll_net_pay_nonnegative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(
        ForeignKey("payroll_runs.id", ondelete="CASCADE"), index=True
    )
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), index=True)
    employee_code_snapshot: Mapped[str] = mapped_column(String(32))
    employee_name_snapshot: Mapped[str] = mapped_column(String(160))
    department_snapshot: Mapped[str] = mapped_column(String(120))
    designation_snapshot: Mapped[str] = mapped_column(String(120))
    employment_type_snapshot: Mapped[EmploymentType] = mapped_column(
        Enum(
            EmploymentType,
            native_enum=False,
            create_constraint=True,
            values_callable=enum_values,
            validate_strings=True,
        )
    )
    bank_name_snapshot: Mapped[str] = mapped_column(String(120), default="")
    bank_account_name_snapshot: Mapped[str] = mapped_column(String(160), default="")
    bank_account_number_snapshot: Mapped[str] = mapped_column(String(64), default="")
    period: Mapped[str] = mapped_column(String(7), index=True)
    fiscal_year: Mapped[str] = mapped_column(
        ForeignKey("fiscal_year_configurations.fiscal_year"), index=True
    )
    gross_earnings: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    taxable_income: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    employee_ssf: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    employer_ssf: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    income_tax: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    security_fund: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    advance_repayment: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    net_pay: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    secret_salary: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0.00"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    run: Mapped[PayrollRun] = relationship(back_populates="slips")
    lines: Mapped[list["PayrollSlipLine"]] = relationship(
        back_populates="slip", cascade="all, delete-orphan", order_by="PayrollSlipLine.id"
    )
    overtime: Mapped["OvertimeEntry | None"] = relationship(
        back_populates="slip", cascade="all, delete-orphan", uselist=False
    )
    advance_repayments: Mapped[list["AdvanceRepayment"]] = relationship(
        back_populates="slip", cascade="all, delete-orphan"
    )


class PayrollSlipLine(Base):
    __tablename__ = "payroll_slip_lines"
    __table_args__ = (
        CheckConstraint("amount >= 0", name="ck_payroll_line_amount_nonnegative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    slip_id: Mapped[int] = mapped_column(
        ForeignKey("payroll_slips.id", ondelete="CASCADE"), index=True
    )
    line_type: Mapped[PayrollLineType] = mapped_column(
        Enum(
            PayrollLineType,
            native_enum=False,
            create_constraint=True,
            values_callable=enum_values,
            validate_strings=True,
        )
    )
    name: Mapped[str] = mapped_column(String(120))
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    taxable: Mapped[bool] = mapped_column(default=False)

    slip: Mapped[PayrollSlip] = relationship(back_populates="lines")


class OvertimeEntry(Base):
    __tablename__ = "overtime_entries"
    __table_args__ = (
        CheckConstraint("hours >= 0", name="ck_overtime_hours_nonnegative"),
        CheckConstraint("hourly_rate >= 0", name="ck_overtime_rate_nonnegative"),
        CheckConstraint("multiplier > 0", name="ck_overtime_multiplier_positive"),
        UniqueConstraint("slip_id", name="uq_overtime_slip"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    slip_id: Mapped[int] = mapped_column(
        ForeignKey("payroll_slips.id", ondelete="CASCADE"), index=True
    )
    hours: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    hourly_rate: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    multiplier: Mapped[Decimal] = mapped_column(Numeric(6, 2), default=Decimal("1.50"))

    slip: Mapped[PayrollSlip] = relationship(back_populates="overtime")


class AdvanceRepayment(Base):
    __tablename__ = "advance_repayments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_advance_repayment_amount_positive"),
        UniqueConstraint("slip_id", "advance_id", name="uq_advance_repayment_per_slip"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    slip_id: Mapped[int] = mapped_column(
        ForeignKey("payroll_slips.id", ondelete="CASCADE"), index=True
    )
    advance_id: Mapped[int] = mapped_column(
        ForeignKey("salary_advances.id"), index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2))

    slip: Mapped[PayrollSlip] = relationship(back_populates="advance_repayments")
    advance: Mapped["SalaryAdvance"] = relationship(back_populates="repayments")
