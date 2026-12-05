from datetime import datetime
from decimal import Decimal

from pydantic import Field, field_validator

from app.models.enums import EmploymentType, PayrollLineType, PayrollRunStatus, PayrollScope
from app.schemas.base import Schema, validate_month_period


class OvertimeInput(Schema):
    employee_id: int = Field(gt=0)
    hours: Decimal = Field(ge=0, max_digits=8, decimal_places=2)
    hourly_rate: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    multiplier: Decimal = Field(default=Decimal("1.50"), gt=0, max_digits=6, decimal_places=2)


class PayrollRunCreate(Schema):
    period: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    fiscal_year: str = Field(min_length=4, max_length=16)
    scope: PayrollScope = PayrollScope.ALL
    overtime: list[OvertimeInput] = Field(default_factory=list)

    @field_validator("period")
    @classmethod
    def valid_period(cls, value: str) -> str:
        return validate_month_period(value)

    @field_validator("overtime")
    @classmethod
    def unique_employee_overtime(cls, overtime: list[OvertimeInput]) -> list[OvertimeInput]:
        employee_ids = [entry.employee_id for entry in overtime]
        if len(employee_ids) != len(set(employee_ids)):
            raise ValueError("Only one overtime entry per employee is allowed")
        return overtime


class PayrollRunRead(Schema):
    id: int
    period: str
    fiscal_year: str
    scope: PayrollScope
    status: PayrollRunStatus
    created_at: datetime


class PayrollSlipLineRead(Schema):
    id: int
    line_type: PayrollLineType
    name: str
    amount: Decimal
    taxable: bool


class PayrollEmployeeSnapshot(Schema):
    employee_code: str
    name: str
    department: str
    designation: str
    employment_type: EmploymentType
    bank_name: str
    bank_account_name: str
    bank_account_number: str


class OvertimeEntryRead(Schema):
    hours: Decimal
    hourly_rate: Decimal
    multiplier: Decimal


class PayrollSlipRead(Schema):
    id: int
    employee_id: int
    period: str
    fiscal_year: str
    employee: PayrollEmployeeSnapshot
    earnings: list[PayrollSlipLineRead] = Field(default_factory=list)
    deductions: list[PayrollSlipLineRead] = Field(default_factory=list)
    overtime: OvertimeEntryRead | None = None
    gross_earnings: Decimal
    taxable_income: Decimal
    employee_ssf: Decimal
    income_tax: Decimal
    security_fund: Decimal
    advance_repayment: Decimal
    net_pay: Decimal


class PayrollSlipAdminRead(PayrollSlipRead):
    employer_ssf: Decimal
    secret_salary: Decimal


class PayrollRunResultRead(Schema):
    run: PayrollRunRead
    slips: list[PayrollSlipAdminRead] = Field(default_factory=list)


class PayrollCostEmployeeRead(Schema):
    employee_id: int
    employee_code: str
    name: str
    secret_salary: Decimal
    employer_ssf: Decimal
    total_employer_cost: Decimal


class PayrollCostReportRead(Schema):
    run_id: int
    period: str
    fiscal_year: str
    scope: PayrollScope
    employees: list[PayrollCostEmployeeRead]
    total_employer_cost: Decimal
