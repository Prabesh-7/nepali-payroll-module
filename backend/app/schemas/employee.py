from datetime import date
from decimal import Decimal

from pydantic import Field, field_validator, model_validator

from app.models.enums import EmploymentType, ReimbursementFrequency
from app.schemas.base import Schema, validate_month_period


class AllowanceCreate(Schema):
    name: str = Field(min_length=1, max_length=120)
    amount: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    taxable: bool = True


class AllowanceUpdate(Schema):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    amount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    taxable: bool | None = None
    active: bool | None = None

    @model_validator(mode="after")
    def validate_changes(self) -> "AllowanceUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one allowance field must be provided")
        if any(getattr(self, name) is None for name in self.model_fields_set):
            raise ValueError("Allowance fields cannot be null")
        return self


class AllowanceRead(AllowanceCreate):
    id: int
    employee_id: int
    active: bool


class EmployeeCreate(Schema):
    employee_code: str = Field(min_length=1, max_length=32)
    name: str = Field(min_length=1, max_length=160)
    department: str = Field(min_length=1, max_length=120)
    designation: str = Field(min_length=1, max_length=120)
    employment_type: EmploymentType
    basic_pay: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    joining_date: date
    bank_name: str = Field(min_length=1, max_length=120)
    bank_account_name: str = Field(min_length=1, max_length=160)
    bank_account_number: str = Field(min_length=1, max_length=64)
    secret_salary: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    allowances: list[AllowanceCreate] = Field(default_factory=list)


class EmployeeUpdate(Schema):
    employee_code: str | None = Field(default=None, min_length=1, max_length=32)
    name: str | None = Field(default=None, min_length=1, max_length=160)
    department: str | None = Field(default=None, min_length=1, max_length=120)
    designation: str | None = Field(default=None, min_length=1, max_length=120)
    employment_type: EmploymentType | None = None
    basic_pay: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    joining_date: date | None = None
    bank_name: str | None = Field(default=None, min_length=1, max_length=120)
    bank_account_name: str | None = Field(default=None, min_length=1, max_length=160)
    bank_account_number: str | None = Field(default=None, min_length=1, max_length=64)
    secret_salary: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    is_active: bool | None = None

    @model_validator(mode="after")
    def reject_explicit_nulls(self) -> "EmployeeUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one employee field must be provided")
        if any(getattr(self, name) is None for name in self.model_fields_set):
            raise ValueError("Employee fields cannot be null")
        return self


class AdvanceCreate(Schema):
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    monthly_repayment: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    issued_on: date = Field(default_factory=date.today)


class AdvanceUpdate(Schema):
    monthly_repayment: Decimal | None = Field(
        default=None, gt=0, max_digits=14, decimal_places=2
    )
    active: bool | None = None

    @model_validator(mode="after")
    def validate_changes(self) -> "AdvanceUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one advance field must be provided")
        if any(getattr(self, name) is None for name in self.model_fields_set):
            raise ValueError("Advance fields cannot be null")
        return self


class AdvanceRead(AdvanceCreate):
    id: int
    employee_id: int
    outstanding_balance: Decimal
    issued_on: date
    active: bool


class ReimbursementCreate(Schema):
    name: str = Field(min_length=1, max_length=120)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    frequency: ReimbursementFrequency
    start_period: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    end_period: str | None = Field(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    taxable: bool = False

    @field_validator("start_period", "end_period")
    @classmethod
    def valid_periods(cls, value: str | None) -> str | None:
        return validate_month_period(value) if value is not None else None

    @model_validator(mode="after")
    def validate_periods(self) -> "ReimbursementCreate":
        if self.end_period and self.end_period < self.start_period:
            raise ValueError("End period must not precede start period")
        if self.frequency == ReimbursementFrequency.ONE_TIME and self.end_period:
            raise ValueError("One-time reimbursements cannot have an end period")
        return self


class ReimbursementUpdate(Schema):
    active: bool | None = None
    end_period: str | None = Field(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$")

    @field_validator("end_period")
    @classmethod
    def valid_end_period(cls, value: str | None) -> str | None:
        return validate_month_period(value) if value is not None else None

    @model_validator(mode="after")
    def validate_changes(self) -> "ReimbursementUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one reimbursement field must be provided")
        if "active" in self.model_fields_set and self.active is None:
            raise ValueError("Active cannot be null")
        return self


class ReimbursementRead(ReimbursementCreate):
    id: int
    employee_id: int
    active: bool
    paid_period: str | None


class EmployeeRead(Schema):
    id: int
    employee_code: str
    name: str
    department: str
    designation: str
    employment_type: EmploymentType
    basic_pay: Decimal
    joining_date: date
    bank_name: str
    bank_account_name: str
    bank_account_number: str
    is_active: bool
    allowances: list[AllowanceRead] = Field(default_factory=list)


class EmployeeAdminRead(EmployeeRead):
    secret_salary: Decimal
    advances: list[AdvanceRead] = Field(default_factory=list)
    reimbursements: list[ReimbursementRead] = Field(default_factory=list)
