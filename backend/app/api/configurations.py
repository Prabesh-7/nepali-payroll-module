from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.api.employees import require_admin
from app.db.session import get_db
from app.models import FiscalYearConfiguration, TaxSlab
from app.schemas import (
    FiscalYearConfigurationCreate,
    FiscalYearConfigurationRead,
    FiscalYearConfigurationUpdate,
)


router = APIRouter(
    prefix="/configurations/fiscal-years",
    tags=["fiscal-year configuration"],
    dependencies=[Depends(require_admin)],
)


def _slabs_from_payload(payload) -> list[TaxSlab]:
    return [
        TaxSlab(**slab.model_dump())
        for slab in payload.tax_slabs
    ]


@router.get("", response_model=list[FiscalYearConfigurationRead])
def list_fiscal_year_configurations(db: Session = Depends(get_db)):
    return db.scalars(
        select(FiscalYearConfiguration)
        .options(selectinload(FiscalYearConfiguration.tax_slabs))
        .order_by(FiscalYearConfiguration.fiscal_year)
    ).all()


@router.get("/{fiscal_year:path}", response_model=FiscalYearConfigurationRead)
def get_fiscal_year_configuration(
    fiscal_year: str,
    db: Session = Depends(get_db),
):
    configuration = db.scalar(
        select(FiscalYearConfiguration)
        .options(selectinload(FiscalYearConfiguration.tax_slabs))
        .where(FiscalYearConfiguration.fiscal_year == fiscal_year)
    )
    if configuration is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Fiscal-year configuration not found",
        )
    return configuration


@router.post(
    "",
    response_model=FiscalYearConfigurationRead,
    status_code=status.HTTP_201_CREATED,
)
def create_fiscal_year_configuration(
    payload: FiscalYearConfigurationCreate,
    db: Session = Depends(get_db),
):
    configuration = FiscalYearConfiguration(
        fiscal_year=payload.fiscal_year,
        employee_ssf_rate=payload.employee_ssf_rate,
        employer_ssf_rate=payload.employer_ssf_rate,
        security_fund_rate=payload.security_fund_rate,
        ssf_tax_exemption_cap=payload.ssf_tax_exemption_cap,
        security_fund_basis=payload.security_fund_basis,
        tax_slabs=_slabs_from_payload(payload),
    )
    db.add(configuration)
    try:
        db.commit()
        db.refresh(configuration)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Fiscal-year configuration already exists",
        ) from error
    return configuration


@router.put(
    "/{fiscal_year:path}",
    response_model=FiscalYearConfigurationRead,
)
def update_fiscal_year_configuration(
    fiscal_year: str,
    payload: FiscalYearConfigurationUpdate,
    db: Session = Depends(get_db),
):
    configuration = db.scalar(
        select(FiscalYearConfiguration)
        .options(selectinload(FiscalYearConfiguration.tax_slabs))
        .where(FiscalYearConfiguration.fiscal_year == fiscal_year)
    )
    if configuration is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Fiscal-year configuration not found",
        )

    configuration.employee_ssf_rate = payload.employee_ssf_rate
    configuration.employer_ssf_rate = payload.employer_ssf_rate
    configuration.security_fund_rate = payload.security_fund_rate
    configuration.ssf_tax_exemption_cap = payload.ssf_tax_exemption_cap
    configuration.security_fund_basis = payload.security_fund_basis
    configuration.tax_slabs.clear()
    db.flush()
    configuration.tax_slabs.extend(_slabs_from_payload(payload))
    db.commit()
    db.refresh(configuration)
    return configuration
