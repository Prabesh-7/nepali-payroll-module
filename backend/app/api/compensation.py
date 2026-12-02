from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.employees import require_admin
from app.db.session import get_db
from app.models import (
    Employee,
    EmployeeAllowance,
    Reimbursement,
    ReimbursementFrequency,
    SalaryAdvance,
)
from app.schemas import (
    AdvanceCreate,
    AdvanceRead,
    AdvanceUpdate,
    AllowanceCreate,
    AllowanceRead,
    AllowanceUpdate,
    ReimbursementCreate,
    ReimbursementRead,
    ReimbursementUpdate,
)


router = APIRouter(
    prefix="/employees/{employee_id}",
    tags=["employee compensation"],
    dependencies=[Depends(require_admin)],
)


def get_employee_or_404(employee_id: int, db: Session) -> Employee:
    employee = db.get(Employee, employee_id)
    if employee is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found",
        )
    return employee


@router.get("/allowances", response_model=list[AllowanceRead])
def list_allowances(employee_id: int, db: Session = Depends(get_db)):
    get_employee_or_404(employee_id, db)
    return db.scalars(
        select(EmployeeAllowance)
        .where(EmployeeAllowance.employee_id == employee_id)
        .order_by(EmployeeAllowance.id)
    ).all()


@router.post("/allowances", response_model=AllowanceRead, status_code=status.HTTP_201_CREATED)
def create_allowance(
    employee_id: int,
    payload: AllowanceCreate,
    db: Session = Depends(get_db),
):
    employee = get_employee_or_404(employee_id, db)
    allowance = EmployeeAllowance(**payload.model_dump())
    employee.allowances.append(allowance)
    db.commit()
    db.refresh(allowance)
    return allowance


@router.patch("/allowances/{allowance_id}", response_model=AllowanceRead)
def update_allowance(
    employee_id: int,
    allowance_id: int,
    payload: AllowanceUpdate,
    db: Session = Depends(get_db),
):
    allowance = db.scalar(
        select(EmployeeAllowance).where(
            EmployeeAllowance.id == allowance_id,
            EmployeeAllowance.employee_id == employee_id,
        )
    )
    if allowance is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Allowance not found",
        )

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(allowance, field, value)
    db.commit()
    db.refresh(allowance)
    return allowance


@router.delete(
    "/allowances/{allowance_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def deactivate_allowance(
    employee_id: int,
    allowance_id: int,
    db: Session = Depends(get_db),
):
    allowance = db.scalar(
        select(EmployeeAllowance).where(
            EmployeeAllowance.id == allowance_id,
            EmployeeAllowance.employee_id == employee_id,
        )
    )
    if allowance is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Allowance not found",
        )
    allowance.active = False
    db.commit()


@router.get("/advances", response_model=list[AdvanceRead])
def list_advances(employee_id: int, db: Session = Depends(get_db)):
    get_employee_or_404(employee_id, db)
    return db.scalars(
        select(SalaryAdvance)
        .where(SalaryAdvance.employee_id == employee_id)
        .order_by(SalaryAdvance.issued_on, SalaryAdvance.id)
    ).all()


@router.post("/advances", response_model=AdvanceRead, status_code=status.HTTP_201_CREATED)
def create_advance(
    employee_id: int,
    payload: AdvanceCreate,
    db: Session = Depends(get_db),
):
    employee = get_employee_or_404(employee_id, db)
    advance = SalaryAdvance(
        **payload.model_dump(),
        outstanding_balance=payload.amount,
    )
    employee.advances.append(advance)
    db.commit()
    db.refresh(advance)
    return advance


@router.patch("/advances/{advance_id}", response_model=AdvanceRead)
def update_advance(
    employee_id: int,
    advance_id: int,
    payload: AdvanceUpdate,
    db: Session = Depends(get_db),
):
    advance = db.scalar(
        select(SalaryAdvance).where(
            SalaryAdvance.id == advance_id,
            SalaryAdvance.employee_id == employee_id,
        )
    )
    if advance is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Advance not found",
        )

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(advance, field, value)
    db.commit()
    db.refresh(advance)
    return advance


@router.get("/reimbursements", response_model=list[ReimbursementRead])
def list_reimbursements(employee_id: int, db: Session = Depends(get_db)):
    get_employee_or_404(employee_id, db)
    return db.scalars(
        select(Reimbursement)
        .where(Reimbursement.employee_id == employee_id)
        .order_by(Reimbursement.start_period, Reimbursement.id)
    ).all()


@router.post(
    "/reimbursements",
    response_model=ReimbursementRead,
    status_code=status.HTTP_201_CREATED,
)
def create_reimbursement(
    employee_id: int,
    payload: ReimbursementCreate,
    db: Session = Depends(get_db),
):
    employee = get_employee_or_404(employee_id, db)
    reimbursement = Reimbursement(**payload.model_dump())
    employee.reimbursements.append(reimbursement)
    db.commit()
    db.refresh(reimbursement)
    return reimbursement


@router.patch("/reimbursements/{reimbursement_id}", response_model=ReimbursementRead)
def update_reimbursement(
    employee_id: int,
    reimbursement_id: int,
    payload: ReimbursementUpdate,
    db: Session = Depends(get_db),
):
    reimbursement = db.scalar(
        select(Reimbursement).where(
            Reimbursement.id == reimbursement_id,
            Reimbursement.employee_id == employee_id,
        )
    )
    if reimbursement is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reimbursement not found",
        )

    changes = payload.model_dump(exclude_unset=True)
    end_period = changes.get("end_period", reimbursement.end_period)
    if end_period and end_period < reimbursement.start_period:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="End period must not precede start period",
        )
    if (
        reimbursement.frequency == ReimbursementFrequency.ONE_TIME
        and end_period is not None
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="One-time reimbursements cannot have an end period",
        )

    for field, value in changes.items():
        setattr(reimbursement, field, value)
    db.commit()
    db.refresh(reimbursement)
    return reimbursement
