from decimal import Decimal

from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.db.session import engine
from app.models import Base, FiscalYearConfiguration, FundBasis, TaxSlab


FY_2083_84 = "2083/84"
FY_2083_84_SLABS = (
    (Decimal("1000000.00"), Decimal("0.01")),
    (Decimal("1500000.00"), Decimal("0.10")),
    (Decimal("2500000.00"), Decimal("0.20")),
    (Decimal("4000000.00"), Decimal("0.27")),
    (None, Decimal("0.29")),
)


def initialize_database(database_engine: Engine = engine) -> None:
    Base.metadata.create_all(bind=database_engine)

    with Session(database_engine) as session, session.begin():
        if session.get(FiscalYearConfiguration, FY_2083_84) is None:
            configuration = FiscalYearConfiguration(
                fiscal_year=FY_2083_84,
                employee_ssf_rate=Decimal("0.11"),
                employer_ssf_rate=Decimal("0.20"),
                security_fund_rate=Decimal("0.00"),
                security_fund_basis=FundBasis.BASIC,
            )
            configuration.tax_slabs = [
                TaxSlab(
                    bracket_order=order,
                    upper_limit=upper_limit,
                    rate=rate,
                )
                for order, (upper_limit, rate) in enumerate(FY_2083_84_SLABS, start=1)
            ]
            session.add(configuration)
