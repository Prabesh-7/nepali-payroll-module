from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.api.employees import require_admin
from app.db.session import get_db
from app.models import PayrollRun, PayrollScope, PayrollSlip
from app.schemas import (
    PayrollCostReportRead,
    PayrollRunCreate,
    PayrollRunRead,
    PayrollRunResultRead,
    PayrollSlipAdminRead,
    PayrollSlipRead,
)
from app.services.payroll import (
    PayrollConflictError,
    PayrollInputError,
    PayrollNotFoundError,
    create_payroll_run,
    payroll_cost_report_payload,
    payroll_slip_payload,
)


router = APIRouter(prefix="/payroll", tags=["payroll"])


def _slip_query():
    return select(PayrollSlip).options(
        selectinload(PayrollSlip.lines),
        selectinload(PayrollSlip.overtime),
    )


def _run_query():
    return select(PayrollRun).options(
        selectinload(PayrollRun.slips).selectinload(PayrollSlip.lines),
        selectinload(PayrollRun.slips).selectinload(PayrollSlip.overtime),
    )


def _slip_or_404(slip_id: int, db: Session) -> PayrollSlip:
    slip = db.scalar(_slip_query().where(PayrollSlip.id == slip_id))
    if slip is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll slip not found",
        )
    return slip


def _run_or_404(run_id: int, db: Session) -> PayrollRun:
    run = db.scalar(_run_query().where(PayrollRun.id == run_id))
    if run is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll run not found",
        )
    return run


def _run_result(run: PayrollRun) -> PayrollRunResultRead:
    slips = [
        PayrollSlipAdminRead.model_validate(payroll_slip_payload(slip))
        for slip in sorted(run.slips, key=lambda item: item.employee_code_snapshot)
    ]
    return PayrollRunResultRead(
        run=PayrollRunRead.model_validate(run),
        slips=slips,
    )


@router.post(
    "/runs",
    response_model=PayrollRunResultRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)],
)
def run_payroll(payload: PayrollRunCreate, db: Session = Depends(get_db)):
    try:
        run = create_payroll_run(db, payload)
        db.commit()
    except PayrollNotFoundError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error
    except PayrollConflictError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error),
        ) from error
    except PayrollInputError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payroll run conflicts with an existing run or slip",
        ) from error

    return _run_result(run)


@router.get(
    "/runs",
    response_model=list[PayrollRunRead],
    dependencies=[Depends(require_admin)],
)
def list_payroll_runs(
    period: str | None = Query(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    scope: PayrollScope | None = None,
    db: Session = Depends(get_db),
):
    statement = select(PayrollRun)
    if period is not None:
        statement = statement.where(PayrollRun.period == period)
    if scope is not None:
        statement = statement.where(PayrollRun.scope == scope)
    return db.scalars(statement.order_by(PayrollRun.period.desc(), PayrollRun.id)).all()


@router.get(
    "/runs/{run_id}",
    response_model=PayrollRunResultRead,
    dependencies=[Depends(require_admin)],
)
def get_payroll_run(run_id: int, db: Session = Depends(get_db)):
    return _run_result(_run_or_404(run_id, db))


@router.get(
    "/runs/{run_id}/cost-report",
    response_model=PayrollCostReportRead,
    dependencies=[Depends(require_admin)],
)
def get_payroll_cost_report(run_id: int, db: Session = Depends(get_db)):
    return payroll_cost_report_payload(_run_or_404(run_id, db))


@router.get("/slips/{slip_id}", response_model=PayrollSlipRead)
def get_employee_payroll_slip(
    slip_id: int,
    db: Session = Depends(get_db),
):
    slip = _slip_or_404(slip_id, db)
    return payroll_slip_payload(slip)


@router.get(
    "/slips/{slip_id}/admin",
    response_model=PayrollSlipAdminRead,
    dependencies=[Depends(require_admin)],
)
def get_admin_payroll_slip(slip_id: int, db: Session = Depends(get_db)):
    return payroll_slip_payload(_slip_or_404(slip_id, db))
