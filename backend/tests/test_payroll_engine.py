from collections.abc import Generator
from decimal import Decimal

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.api import router
from app.db.initialize import FY_2083_84, initialize_database
from app.db.session import create_database_engine, get_db
from app.engine.calculator import calculate_progressive_annual_tax
from app.models import TaxSlab


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    engine = create_database_engine("sqlite:///:memory:")
    initialize_database(engine)
    test_session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_get_db() -> Generator[Session, None, None]:
        with test_session() as session:
            yield session

    application = FastAPI()
    application.include_router(router)
    application.dependency_overrides[get_db] = override_get_db

    with TestClient(application) as test_client:
        yield test_client

    engine.dispose()


def employee_payload(
    employee_code: str,
    employment_type: str = "non_ssf",
    basic_pay: str = "100000.00",
    *,
    secret_salary: str = "0.00",
    allowances: list[dict] | None = None,
) -> dict:
    return {
        "employee_code": employee_code,
        "name": f"Employee {employee_code}",
        "department": "Finance",
        "designation": "Payroll Officer",
        "employment_type": employment_type,
        "basic_pay": basic_pay,
        "joining_date": "2023-04-15",
        "bank_name": "Example Bank",
        "bank_account_name": f"Employee {employee_code}",
        "bank_account_number": f"0000{employee_code[-4:]}",
        "secret_salary": secret_salary,
        "allowances": allowances or [],
    }


def create_employee(
    client: TestClient,
    employee_code: str,
    employment_type: str = "non_ssf",
    basic_pay: str = "100000.00",
    *,
    secret_salary: str = "0.00",
    allowances: list[dict] | None = None,
) -> dict:
    response = client.post(
        "/api/employees",
        json=employee_payload(
            employee_code,
            employment_type,
            basic_pay,
            secret_salary=secret_salary,
            allowances=allowances,
        ),
        headers={"X-Role": "admin"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def run_payload(period: str, **overrides) -> dict:
    return {
        "period": period,
        "fiscal_year": FY_2083_84,
        "scope": "all",
        "overtime": [],
        **overrides,
    }


def test_progressive_tax_at_slab_boundaries():
    slabs = [
        TaxSlab(bracket_order=1, upper_limit=Decimal("1000000"), rate=Decimal("0.01")),
        TaxSlab(bracket_order=2, upper_limit=Decimal("1500000"), rate=Decimal("0.10")),
        TaxSlab(bracket_order=3, upper_limit=Decimal("2500000"), rate=Decimal("0.20")),
        TaxSlab(bracket_order=4, upper_limit=Decimal("4000000"), rate=Decimal("0.27")),
        TaxSlab(bracket_order=5, upper_limit=None, rate=Decimal("0.29")),
    ]

    assert calculate_progressive_annual_tax(Decimal("0"), slabs) == Decimal("0.00")
    assert calculate_progressive_annual_tax(Decimal("1000000"), slabs) == Decimal("10000.00")
    assert calculate_progressive_annual_tax(Decimal("1000001"), slabs) == Decimal("10000.10")
    assert calculate_progressive_annual_tax(Decimal("1500000"), slabs) == Decimal("60000.00")
    assert calculate_progressive_annual_tax(Decimal("2500000"), slabs) == Decimal("260000.00")
    assert calculate_progressive_annual_tax(Decimal("4000000"), slabs) == Decimal("665000.00")
    assert calculate_progressive_annual_tax(Decimal("5000000"), slabs) == Decimal("955000.00")


def test_ssf_tds_secret_salary_and_admin_cost_reporting(client: TestClient):
    ssf_employee = create_employee(
        client,
        "SSF-1001",
        employment_type="ssf",
        secret_salary="5000.00",
    )
    non_ssf_employee = create_employee(
        client,
        "NON-1001",
        employment_type="non_ssf",
        secret_salary="5000.00",
    )

    response = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-07"),
        headers={"X-Role": "admin"},
    )
    assert response.status_code == 201, response.text
    slips = {
        slip["employee"]["employee_code"]: slip
        for slip in response.json()["slips"]
    }
    ssf_slip = slips["SSF-1001"]
    non_ssf_slip = slips["NON-1001"]

    assert ssf_slip["employee_ssf"] == "11000.00"
    assert ssf_slip["employer_ssf"] == "20000.00"
    assert ssf_slip["taxable_income"] == "89000.00"
    assert ssf_slip["income_tax"] == "1400.00"
    assert ssf_slip["net_pay"] == "87600.00"
    assert ssf_slip["secret_salary"] == "5000.00"

    assert non_ssf_slip["employee_ssf"] == "0.00"
    assert non_ssf_slip["employer_ssf"] == "0.00"
    assert non_ssf_slip["taxable_income"] == "100000.00"
    assert non_ssf_slip["income_tax"] == "2500.00"
    assert non_ssf_slip["net_pay"] == "97500.00"
    assert "Employee SSF contribution" not in {
        line["name"] for line in non_ssf_slip["deductions"]
    }

    employee_slip = client.get(
        f"/api/payroll/slips/{ssf_slip['id']}",
        headers={"X-Role": "employee"},
    )
    assert employee_slip.status_code == 200
    assert "secret_salary" not in employee_slip.json()
    assert "employer_ssf" not in employee_slip.json()
    assert "5000.00" not in str(employee_slip.json())

    admin_slip = client.get(
        f"/api/payroll/slips/{ssf_slip['id']}/admin",
        headers={"X-Role": "admin"},
    )
    assert admin_slip.status_code == 200
    assert admin_slip.json()["secret_salary"] == "5000.00"

    cost_report = client.get(
        f"/api/payroll/runs/{response.json()['run']['id']}/cost-report",
        headers={"X-Role": "admin"},
    )
    assert cost_report.status_code == 200
    assert cost_report.json()["total_employer_cost"] == "230000.00"
    assert {row["employee_id"] for row in cost_report.json()["employees"]} == {
        ssf_employee["id"],
        non_ssf_employee["id"],
    }


def test_allowances_overtime_reimbursements_and_advance_recovery(client: TestClient):
    employee = create_employee(
        client,
        "PAY-2001",
        basic_pay="60000.00",
    )
    employee_id = employee["id"]
    headers = {"X-Role": "admin"}

    first_allowance = client.post(
        f"/api/employees/{employee_id}/allowances",
        json={"name": "Transport", "amount": "2000.00", "taxable": True},
        headers=headers,
    )
    assert first_allowance.status_code == 201
    allowance_id = first_allowance.json()["id"]
    updated_allowance = client.patch(
        f"/api/employees/{employee_id}/allowances/{allowance_id}",
        json={"amount": "2500.00"},
        headers=headers,
    )
    assert updated_allowance.status_code == 200
    assert updated_allowance.json()["amount"] == "2500.00"

    removable_allowance = client.post(
        f"/api/employees/{employee_id}/allowances",
        json={"name": "Temporary", "amount": "999.00", "taxable": False},
        headers=headers,
    ).json()
    removed = client.delete(
        f"/api/employees/{employee_id}/allowances/{removable_allowance['id']}",
        headers=headers,
    )
    assert removed.status_code == 204

    advance = client.post(
        f"/api/employees/{employee_id}/advances",
        json={
            "amount": "10000.00",
            "monthly_repayment": "4000.00",
            "issued_on": "2026-06-30",
        },
        headers=headers,
    )
    assert advance.status_code == 201

    one_time = client.post(
        f"/api/employees/{employee_id}/reimbursements",
        json={
            "name": "One-time travel",
            "amount": "1200.00",
            "frequency": "one_time",
            "start_period": "2026-07",
            "taxable": False,
        },
        headers=headers,
    )
    assert one_time.status_code == 201

    recurring = client.post(
        f"/api/employees/{employee_id}/reimbursements",
        json={
            "name": "Internet",
            "amount": "2000.00",
            "frequency": "recurring",
            "start_period": "2026-07",
            "taxable": False,
        },
        headers=headers,
    )
    assert recurring.status_code == 201
    recurring_id = recurring.json()["id"]
    stopped = client.patch(
        f"/api/employees/{employee_id}/reimbursements/{recurring_id}",
        json={"end_period": "2026-08"},
        headers=headers,
    )
    assert stopped.status_code == 200

    tax_slabs = [
        {"bracket_order": 1, "upper_limit": "1000000.00", "rate": "0.01"},
        {"bracket_order": 2, "upper_limit": "1500000.00", "rate": "0.10"},
        {"bracket_order": 3, "upper_limit": "2500000.00", "rate": "0.20"},
        {"bracket_order": 4, "upper_limit": "4000000.00", "rate": "0.27"},
        {"bracket_order": 5, "upper_limit": None, "rate": "0.29"},
    ]
    configuration = client.put(
        f"/api/configurations/fiscal-years/{FY_2083_84}",
        json={
            "employee_ssf_rate": "0.11",
            "employer_ssf_rate": "0.20",
            "security_fund_rate": "0.01",
            "ssf_tax_exemption_cap": None,
            "security_fund_basis": "basic",
            "tax_slabs": tax_slabs,
        },
        headers=headers,
    )
    assert configuration.status_code == 200, configuration.text
    assert configuration.json()["security_fund_rate"] == "0.010000"

    july = client.post(
        "/api/payroll/runs",
        json=run_payload(
            "2026-07",
            overtime=[
                {
                    "employee_id": employee_id,
                    "hours": "5.00",
                    "hourly_rate": "200.00",
                    "multiplier": "1.50",
                }
            ],
        ),
        headers=headers,
    )
    assert july.status_code == 201, july.text
    july_slip = july.json()["slips"][0]
    assert july_slip["gross_earnings"] == "67200.00"
    assert july_slip["income_tax"] == "640.00"
    assert july_slip["security_fund"] == "600.00"
    assert july_slip["advance_repayment"] == "4000.00"
    assert july_slip["net_pay"] == "61960.00"
    assert {line["name"] for line in july_slip["earnings"]} == {
        "Basic Pay",
        "Transport",
        "Overtime",
        "One-time travel",
        "Internet",
    }

    august = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-08"),
        headers=headers,
    )
    assert august.status_code == 201, august.text
    august_slip = august.json()["slips"][0]
    assert august_slip["gross_earnings"] == "64500.00"
    assert august_slip["advance_repayment"] == "4000.00"
    assert august_slip["net_pay"] == "59275.00"
    assert "One-time travel" not in {line["name"] for line in august_slip["earnings"]}

    september = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-09"),
        headers=headers,
    )
    assert september.status_code == 201, september.text
    september_slip = september.json()["slips"][0]
    assert september_slip["gross_earnings"] == "62500.00"
    assert september_slip["advance_repayment"] == "2000.00"
    assert september_slip["net_pay"] == "59275.00"
    assert "Internet" not in {line["name"] for line in september_slip["earnings"]}

    employee_after_repayments = client.get(
        f"/api/employees/{employee_id}",
        headers=headers,
    ).json()
    assert employee_after_repayments["advances"][0]["outstanding_balance"] == "0.00"
    assert employee_after_repayments["advances"][0]["active"] is False
    reimbursements = {
        item["name"]: item
        for item in employee_after_repayments["reimbursements"]
    }
    assert reimbursements["One-time travel"]["paid_period"] == "2026-07"


def test_taxable_one_time_reimbursement_is_counted_once_in_annual_projection(
    client: TestClient,
):
    employee = create_employee(
        client,
        "PAY-2501",
        employment_type="non_ssf",
        basic_pay="100000.00",
    )
    reimbursement = client.post(
        f"/api/employees/{employee['id']}/reimbursements",
        json={
            "name": "Taxable one-time adjustment",
            "amount": "12000.00",
            "frequency": "one_time",
            "start_period": "2026-07",
            "taxable": True,
        },
        headers={"X-Role": "admin"},
    )
    assert reimbursement.status_code == 201

    payroll = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-07"),
        headers={"X-Role": "admin"},
    )
    assert payroll.status_code == 201, payroll.text
    slip = payroll.json()["slips"][0]

    assert slip["gross_earnings"] == "112000.00"
    assert slip["taxable_income"] == "101000.00"
    assert slip["income_tax"] == "3700.00"
    assert slip["net_pay"] == "108300.00"

    regular_period_taxes = []
    for year, months in ((2026, range(8, 13)), (2027, range(1, 7))):
        for month in months:
            response = client.post(
                "/api/payroll/runs",
                json=run_payload(f"{year}-{month:02d}"),
                headers={"X-Role": "admin"},
            )
            assert response.status_code == 201, response.text
            regular_slip = response.json()["slips"][0]
            assert regular_slip["income_tax"] == "2500.00"
            regular_period_taxes.append(Decimal(regular_slip["income_tax"]))

    annual_withholding = Decimal(slip["income_tax"]) + sum(
        regular_period_taxes,
        Decimal("0.00"),
    )
    assert annual_withholding == Decimal("31200.00")


def test_payroll_and_reimbursement_periods_reject_year_zero(client: TestClient):
    invalid_payroll = client.post(
        "/api/payroll/runs",
        json=run_payload("0000-01"),
        headers={"X-Role": "admin"},
    )
    assert invalid_payroll.status_code == 422

    employee = create_employee(client, "PERIOD-1001")
    invalid_reimbursement = client.post(
        f"/api/employees/{employee['id']}/reimbursements",
        json={
            "name": "Invalid period",
            "amount": "100.00",
            "frequency": "recurring",
            "start_period": "0000-01",
        },
        headers={"X-Role": "admin"},
    )
    assert invalid_reimbursement.status_code == 422


def test_scope_and_conflict_handling(client: TestClient):
    ssf_employee = create_employee(client, "SSF-3001", employment_type="ssf")
    create_employee(client, "NON-3001", employment_type="non_ssf")

    ssf_run = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-07", scope="ssf"),
        headers={"X-Role": "admin"},
    )
    assert ssf_run.status_code == 201
    assert [slip["employee_id"] for slip in ssf_run.json()["slips"]] == [
        ssf_employee["id"]
    ]

    duplicate = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-07", scope="ssf"),
        headers={"X-Role": "admin"},
    )
    assert duplicate.status_code == 409

    non_ssf_run = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-07", scope="non_ssf"),
        headers={"X-Role": "admin"},
    )
    assert non_ssf_run.status_code == 201

    mixed_overtime = client.post(
        "/api/payroll/runs",
        json=run_payload(
            "2026-08",
            scope="ssf",
            overtime=[
                {
                    "employee_id": 2,
                    "hours": "1",
                    "hourly_rate": "100",
                    "multiplier": "1.5",
                }
            ],
        ),
        headers={"X-Role": "admin"},
    )
    assert mixed_overtime.status_code == 422


def test_joining_date_excludes_future_employees_and_prorates_first_period(
    client: TestClient,
):
    mid_month_employee = employee_payload(
        "JOIN-1001",
        employment_type="non_ssf",
        basic_pay="100000.00",
    )
    mid_month_employee["joining_date"] = "2026-07-16"
    future_employee = employee_payload(
        "JOIN-1002",
        employment_type="non_ssf",
        basic_pay="100000.00",
    )
    future_employee["joining_date"] = "2026-08-01"

    for payload in (mid_month_employee, future_employee):
        response = client.post(
            "/api/employees",
            json=payload,
            headers={"X-Role": "admin"},
        )
        assert response.status_code == 201, response.text

    july = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-07"),
        headers={"X-Role": "admin"},
    )

    assert july.status_code == 201, july.text
    slips = july.json()["slips"]
    assert [slip["employee"]["employee_code"] for slip in slips] == ["JOIN-1001"]
    assert slips[0]["gross_earnings"] == "51612.90"
    assert slips[0]["income_tax"] == "2500.00"
    assert slips[0]["net_pay"] == "49112.90"


def test_advance_repayment_starts_in_period_after_issue_month(client: TestClient):
    employee = create_employee(
        client,
        "ADV-4001",
        employment_type="non_ssf",
        basic_pay="60000.00",
    )
    headers = {"X-Role": "admin"}
    advance = client.post(
        f"/api/employees/{employee['id']}/advances",
        json={
            "amount": "10000.00",
            "monthly_repayment": "4000.00",
            "issued_on": "2026-07-15",
        },
        headers=headers,
    )
    assert advance.status_code == 201, advance.text

    july = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-07"),
        headers=headers,
    )
    assert july.status_code == 201, july.text
    assert july.json()["slips"][0]["advance_repayment"] == "0.00"

    august = client.post(
        "/api/payroll/runs",
        json=run_payload("2026-08"),
        headers=headers,
    )
    assert august.status_code == 201, august.text
    assert august.json()["slips"][0]["advance_repayment"] == "4000.00"

    employee_after_payroll = client.get(
        f"/api/employees/{employee['id']}",
        headers=headers,
    )
    assert employee_after_payroll.json()["advances"][0]["outstanding_balance"] == "6000.00"


def test_overtime_tax_is_withheld_as_current_period_income(client: TestClient):
    employee = create_employee(
        client,
        "OT-5001",
        employment_type="non_ssf",
        basic_pay="300000.00",
    )

    response = client.post(
        "/api/payroll/runs",
        json=run_payload(
            "2026-07",
            overtime=[
                {
                    "employee_id": employee["id"],
                    "hours": "100.00",
                    "hourly_rate": "1000.00",
                    "multiplier": "1.00",
                }
            ],
        ),
        headers={"X-Role": "admin"},
    )

    assert response.status_code == 201, response.text
    slip = response.json()["slips"][0]
    assert slip["gross_earnings"] == "400000.00"
    assert slip["taxable_income"] == "308333.33"
    assert slip["income_tax"] == "73416.67"
    assert slip["net_pay"] == "326583.33"
