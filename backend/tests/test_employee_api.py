from collections.abc import Generator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.api import router
from app.db.session import create_database_engine, get_db
from app.models import Base


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    engine = create_database_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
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


def employee_payload(employee_code: str = "NP-2001") -> dict:
    return {
        "employee_code": employee_code,
        "name": "Kiran Thapa",
        "department": "Finance",
        "designation": "Payroll Officer",
        "employment_type": "ssf",
        "basic_pay": "65000.00",
        "joining_date": "2023-04-15",
        "bank_name": "Example Bank",
        "bank_account_name": "Kiran Thapa",
        "bank_account_number": "000012345678",
        "secret_salary": "5000.00",
        "allowances": [
            {"name": "Dearness Allowance", "amount": "9000.00", "taxable": True}
        ],
    }


def test_employee_crud_filters_and_secret_visibility(client: TestClient):
    unauthorized = client.post("/api/employees", json=employee_payload())
    assert unauthorized.status_code == 403

    created = client.post(
        "/api/employees",
        json=employee_payload(),
        headers={"X-Role": "admin"},
    )
    assert created.status_code == 201
    employee = created.json()
    employee_id = employee["id"]
    assert employee["employment_type"] == "ssf"
    assert employee["basic_pay"] == "65000.00"
    assert employee["secret_salary"] == "5000.00"
    assert employee["allowances"][0]["name"] == "Dearness Allowance"

    employee_view = client.get(f"/api/employees/{employee_id}")
    assert employee_view.status_code == 200
    assert "secret_salary" not in employee_view.json()

    admin_view = client.get(
        f"/api/employees/{employee_id}",
        headers={"X-Role": "admin"},
    )
    assert admin_view.json()["secret_salary"] == "5000.00"

    updated = client.patch(
        f"/api/employees/{employee_id}",
        json={"employee_code": "NP-2002", "department": "People"},
        headers={"X-Role": "admin"},
    )
    assert updated.status_code == 200
    assert updated.json()["employee_code"] == "NP-2002"
    assert updated.json()["department"] == "People"

    non_ssf_filter = client.get("/api/employees?employment_type=non_ssf")
    assert non_ssf_filter.status_code == 200
    assert non_ssf_filter.json() == []

    deleted = client.delete(
        f"/api/employees/{employee_id}",
        headers={"X-Role": "admin"},
    )
    assert deleted.status_code == 204
    assert client.get(f"/api/employees/{employee_id}").status_code == 404
    assert client.get("/api/employees?include_inactive=true").status_code == 403
    inactive = client.get(
        "/api/employees?include_inactive=true",
        headers={"X-Role": "admin"},
    )
    assert inactive.status_code == 200
    assert inactive.json()[0]["is_active"] is False


def test_employee_create_rejects_duplicate_ids_and_invalid_pay(client: TestClient):
    headers = {"X-Role": "admin"}
    assert client.post("/api/employees", json=employee_payload(), headers=headers).status_code == 201
    duplicate = client.post("/api/employees", json=employee_payload(), headers=headers)
    assert duplicate.status_code == 409

    invalid_payload = employee_payload("NP-2003")
    invalid_payload["basic_pay"] = "0"
    invalid = client.post("/api/employees", json=invalid_payload, headers=headers)
    assert invalid.status_code == 422


def test_employee_update_rejects_empty_or_null_payload(client: TestClient):
    created = client.post(
        "/api/employees",
        json=employee_payload(),
        headers={"X-Role": "admin"},
    )
    employee_id = created.json()["id"]
    headers = {"X-Role": "admin"}

    assert client.patch(f"/api/employees/{employee_id}", json={}, headers=headers).status_code == 422
    assert client.patch(
        f"/api/employees/{employee_id}",
        json={"name": None},
        headers=headers,
    ).status_code == 422
