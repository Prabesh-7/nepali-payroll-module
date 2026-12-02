from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models import Employee, EmployeeAllowance, EmploymentType
from app.schemas import EmployeeAdminRead, EmployeeCreate, EmployeeRead, EmployeeUpdate


router = APIRouter(prefix="/employees", tags=["employees"])
Role = Literal["admin", "employee"]


def require_admin(x_role: Role = Header(default="employee")) -> None:
    if x_role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin role required",
        )


def employee_response(employee: Employee, *, is_admin: bool) -> dict:
    schema = EmployeeAdminRead if is_admin else EmployeeRead
    return schema.model_validate(employee).model_dump(mode="json")


@router.get("")
def list_employees(
    employment_type: EmploymentType | None = None,
    include_inactive: bool = False,
    x_role: Role = Header(default="employee"),
    db: Session = Depends(get_db),
) -> list[dict]:
    is_admin = x_role == "admin"
    if include_inactive and not is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can view inactive employees",
        )

    statement = select(Employee).options(selectinload(Employee.allowances))
    if is_admin:
        statement = statement.options(
            selectinload(Employee.advances),
            selectinload(Employee.reimbursements),
        )
    if not include_inactive:
        statement = statement.where(Employee.is_active.is_(True))
    if employment_type is not None:
        statement = statement.where(Employee.employment_type == employment_type)

    employees = db.scalars(statement.order_by(Employee.employee_code)).all()
    return [employee_response(employee, is_admin=is_admin) for employee in employees]


@router.get("/{employee_id}")
def get_employee(
    employee_id: int,
    x_role: Role = Header(default="employee"),
    db: Session = Depends(get_db),
) -> dict:
    is_admin = x_role == "admin"
    statement = select(Employee).options(selectinload(Employee.allowances))
    if is_admin:
        statement = statement.options(
            selectinload(Employee.advances),
            selectinload(Employee.reimbursements),
        )
    statement = statement.where(Employee.id == employee_id)
    if not is_admin:
        statement = statement.where(Employee.is_active.is_(True))

    employee = db.scalar(statement)
    if employee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
    return employee_response(employee, is_admin=is_admin)


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin)])
def create_employee(payload: EmployeeCreate, db: Session = Depends(get_db)) -> dict:
    values = payload.model_dump(exclude={"allowances"})
    employee = Employee(**values)
    employee.allowances = [
        EmployeeAllowance(**allowance.model_dump()) for allowance in payload.allowances
    ]
    db.add(employee)

    try:
        db.commit()
        db.refresh(employee)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Employee ID already exists",
        ) from error

    return employee_response(employee, is_admin=True)


@router.patch("/{employee_id}", dependencies=[Depends(require_admin)])
def update_employee(
    employee_id: int,
    payload: EmployeeUpdate,
    db: Session = Depends(get_db),
) -> dict:
    employee = db.scalar(
        select(Employee)
        .options(
            selectinload(Employee.allowances),
            selectinload(Employee.advances),
            selectinload(Employee.reimbursements),
        )
        .where(Employee.id == employee_id)
    )
    if employee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(employee, field, value)

    try:
        db.commit()
        db.refresh(employee)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Employee ID already exists",
        ) from error

    return employee_response(employee, is_admin=True)


@router.delete(
    "/{employee_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_admin)],
)
def deactivate_employee(employee_id: int, db: Session = Depends(get_db)) -> Response:
    employee = db.get(Employee, employee_id)
    if employee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

    employee.is_active = False
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
