from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Numeric,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import EmploymentType, ReimbursementFrequency


def enum_values(enum_class: type[EmploymentType] | type[ReimbursementFrequency]) -> list[str]:
    return [member.value for member in enum_class]


class Employee(Base):
    __tablename__ = "employees"
    __table_args__ = (
        CheckConstraint("basic_pay > 0", name="ck_employee_basic_pay_positive"),
        CheckConstraint("secret_salary >= 0", name="ck_employee_secret_salary_nonnegative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    employee_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    department: Mapped[str] = mapped_column(String(120))
    designation: Mapped[str] = mapped_column(String(120))
    employment_type: Mapped[EmploymentType] = mapped_column(
        Enum(
            EmploymentType,
            native_enum=False,
            create_constraint=True,
            values_callable=enum_values,
            validate_strings=True,
        ),
        index=True,
    )
    basic_pay: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    joining_date: Mapped[date] = mapped_column(Date)
    bank_name: Mapped[str] = mapped_column(String(120), default="")
    bank_account_name: Mapped[str] = mapped_column(String(160), default="")
    bank_account_number: Mapped[str] = mapped_column(String(64), default="")
    secret_salary: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0.00"))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    allowances: Mapped[list["EmployeeAllowance"]] = relationship(
        back_populates="employee", cascade="all, delete-orphan"
    )
    advances: Mapped[list["SalaryAdvance"]] = relationship(
        back_populates="employee", cascade="all, delete-orphan"
    )
    reimbursements: Mapped[list["Reimbursement"]] = relationship(
        back_populates="employee", cascade="all, delete-orphan"
    )


class EmployeeAllowance(Base):
    __tablename__ = "employee_allowances"
    __table_args__ = (
        CheckConstraint("amount >= 0", name="ck_employee_allowance_amount_nonnegative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    taxable: Mapped[bool] = mapped_column(Boolean, default=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    employee: Mapped[Employee] = relationship(back_populates="allowances")


class SalaryAdvance(Base):
    __tablename__ = "salary_advances"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_salary_advance_amount_positive"),
        CheckConstraint("outstanding_balance >= 0", name="ck_salary_advance_balance_nonnegative"),
        CheckConstraint(
            "outstanding_balance <= amount",
            name="ck_salary_advance_balance_within_amount",
        ),
        CheckConstraint("monthly_repayment > 0", name="ck_salary_advance_repayment_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="CASCADE"), index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    outstanding_balance: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    monthly_repayment: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    issued_on: Mapped[date] = mapped_column(Date, default=date.today)
    active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)

    employee: Mapped[Employee] = relationship(back_populates="advances")
    repayments: Mapped[list["AdvanceRepayment"]] = relationship(back_populates="advance")


class Reimbursement(Base):
    __tablename__ = "reimbursements"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_reimbursement_amount_positive"),
        CheckConstraint(
            "end_period IS NULL OR end_period >= start_period",
            name="ck_reimbursement_period_order",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    employee_id: Mapped[int] = mapped_column(
        ForeignKey("employees.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    frequency: Mapped[ReimbursementFrequency] = mapped_column(
        Enum(
            ReimbursementFrequency,
            native_enum=False,
            create_constraint=True,
            values_callable=enum_values,
            validate_strings=True,
        )
    )
    start_period: Mapped[str] = mapped_column(String(7))
    end_period: Mapped[str | None] = mapped_column(String(7), nullable=True)
    taxable: Mapped[bool] = mapped_column(Boolean, default=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    paid_period: Mapped[str | None] = mapped_column(String(7), nullable=True)

    employee: Mapped[Employee] = relationship(back_populates="reimbursements")
