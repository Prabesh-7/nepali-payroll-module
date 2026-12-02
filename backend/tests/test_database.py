from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.initialize import FY_2083_84, initialize_database
from app.db.session import create_database_engine
from app.models import (
    Employee,
    EmployeeAllowance,
    FiscalYearConfiguration,
    FundBasis,
    PayrollRun,
    PayrollScope,
    PayrollSlip,
    Reimbursement,
    ReimbursementFrequency,
    SalaryAdvance,
    TaxSlab,
)


@pytest.fixture
def database_engine():
    test_engine = create_database_engine("sqlite:///:memory:")
    yield test_engine
    test_engine.dispose()


def test_initialization_creates_schema_and_seeds_default_fiscal_rules(database_engine):
    initialize_database(database_engine)
    initialize_database(database_engine)

    with Session(database_engine) as session:
        configuration = session.get(FiscalYearConfiguration, FY_2083_84)
        slabs = session.scalars(
            select(TaxSlab)
            .where(TaxSlab.fiscal_year == FY_2083_84)
            .order_by(TaxSlab.bracket_order)
        ).all()

        assert configuration is not None
        assert configuration.employee_ssf_rate == Decimal("0.110000")
        assert configuration.employer_ssf_rate == Decimal("0.200000")
        assert configuration.security_fund_basis == FundBasis.BASIC
        assert [slab.upper_limit for slab in slabs] == [
            Decimal("1000000.00"),
            Decimal("1500000.00"),
            Decimal("2500000.00"),
            Decimal("4000000.00"),
            None,
        ]
        assert [slab.rate for slab in slabs] == [
            Decimal("0.010000"),
            Decimal("0.100000"),
            Decimal("0.200000"),
            Decimal("0.270000"),
            Decimal("0.290000"),
        ]


def test_initialization_does_not_overwrite_existing_fiscal_configuration(database_engine):
    initialize_database(database_engine)

    with Session(database_engine) as session:
        configuration = session.get(FiscalYearConfiguration, FY_2083_84)
        configuration.security_fund_rate = Decimal("0.015")
        session.commit()

    initialize_database(database_engine)

    with Session(database_engine) as session:
        configuration = session.get(FiscalYearConfiguration, FY_2083_84)
        assert configuration.security_fund_rate == Decimal("0.015000")


def test_database_persists_employee_payroll_snapshots_and_relationships(database_engine):
    initialize_database(database_engine)

    with Session(database_engine) as session, session.begin():
        employee = Employee(
            employee_code="DB-001",
            name="Sample Employee",
            department="Finance",
            designation="Officer",
            employment_type="ssf",
            basic_pay=Decimal("65000.00"),
            joining_date=date(2024, 1, 1),
        )
        employee.allowances.append(
            EmployeeAllowance(name="Transport Allowance", amount=Decimal("2500.00"))
        )
        employee.advances.append(
            SalaryAdvance(
                amount=Decimal("10000.00"),
                outstanding_balance=Decimal("10000.00"),
                monthly_repayment=Decimal("2000.00"),
            )
        )
        employee.reimbursements.append(
            Reimbursement(
                name="Internet",
                amount=Decimal("1500.00"),
                frequency=ReimbursementFrequency.RECURRING,
                start_period="2026-07",
            )
        )
        run = PayrollRun(
            period="2026-12",
            fiscal_year=FY_2083_84,
            scope=PayrollScope.SSF,
        )
        session.add_all([employee, run])
        session.flush()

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
            period=run.period,
            fiscal_year=run.fiscal_year,
            gross_earnings=Decimal("69000.00"),
            taxable_income=Decimal("61850.00"),
            employee_ssf=Decimal("7150.00"),
            employer_ssf=Decimal("13000.00"),
            income_tax=Decimal("618.50"),
            security_fund=Decimal("0.00"),
            advance_repayment=Decimal("2000.00"),
            net_pay=Decimal("59231.50"),
            secret_salary=Decimal("5000.00"),
        )
        session.add(slip)

    with Session(database_engine) as session:
        employee = session.scalar(select(Employee).where(Employee.employee_code == "DB-001"))
        slip = session.scalar(select(PayrollSlip).where(PayrollSlip.period == "2026-12"))
        assert employee is not None and len(employee.allowances) == 1
        assert len(employee.advances) == 1
        assert len(employee.reimbursements) == 1
        assert slip is not None

        employee.name = "Updated Name"
        session.commit()
        session.refresh(slip)

        assert employee.name == "Updated Name"
        assert slip.employee_name_snapshot == "Sample Employee"


def test_sqlite_enforces_foreign_keys(database_engine):
    initialize_database(database_engine)

    with Session(database_engine) as session:
        session.add(
            EmployeeAllowance(
                employee_id=987654,
                name="Orphan allowance",
                amount=Decimal("100.00"),
            )
        )
        with pytest.raises(IntegrityError):
            session.commit()
