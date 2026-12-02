from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, Enum, ForeignKey, Integer, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.enums import FundBasis


class FiscalYearConfiguration(Base):
    __tablename__ = "fiscal_year_configurations"
    __table_args__ = (
        CheckConstraint(
            "employee_ssf_rate >= 0 AND employee_ssf_rate <= 1",
            name="ck_fiscal_employee_ssf_rate",
        ),
        CheckConstraint(
            "employer_ssf_rate >= 0 AND employer_ssf_rate <= 1",
            name="ck_fiscal_employer_ssf_rate",
        ),
        CheckConstraint(
            "security_fund_rate >= 0 AND security_fund_rate <= 1",
            name="ck_fiscal_security_fund_rate",
        ),
        CheckConstraint(
            "ssf_tax_exemption_cap IS NULL OR ssf_tax_exemption_cap >= 0",
            name="ck_fiscal_ssf_tax_exemption_cap",
        ),
    )

    fiscal_year: Mapped[str] = mapped_column(String(16), primary_key=True)
    employee_ssf_rate: Mapped[Decimal] = mapped_column(
        Numeric(7, 6), default=Decimal("0.11")
    )
    employer_ssf_rate: Mapped[Decimal] = mapped_column(
        Numeric(7, 6), default=Decimal("0.20")
    )
    security_fund_rate: Mapped[Decimal] = mapped_column(
        Numeric(7, 6), default=Decimal("0.00")
    )
    ssf_tax_exemption_cap: Mapped[Decimal | None] = mapped_column(
        Numeric(14, 2), nullable=True
    )
    security_fund_basis: Mapped[FundBasis] = mapped_column(
        Enum(
            FundBasis,
            native_enum=False,
            create_constraint=True,
            values_callable=lambda values: [item.value for item in values],
        ),
        default=FundBasis.BASIC,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    tax_slabs: Mapped[list["TaxSlab"]] = relationship(
        back_populates="fiscal_year_configuration",
        cascade="all, delete-orphan",
        order_by="TaxSlab.bracket_order",
    )


class TaxSlab(Base):
    __tablename__ = "tax_slabs"
    __table_args__ = (
        CheckConstraint("bracket_order >= 1", name="ck_tax_slab_order_positive"),
        CheckConstraint("upper_limit IS NULL OR upper_limit > 0", name="ck_tax_slab_limit_positive"),
        CheckConstraint("rate >= 0 AND rate <= 1", name="ck_tax_slab_rate"),
        UniqueConstraint("fiscal_year", "bracket_order", name="uq_tax_slab_fiscal_order"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    fiscal_year: Mapped[str] = mapped_column(
        ForeignKey("fiscal_year_configurations.fiscal_year", ondelete="CASCADE"),
        index=True,
    )
    bracket_order: Mapped[int] = mapped_column(Integer)
    upper_limit: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    rate: Mapped[Decimal] = mapped_column(Numeric(7, 6))

    fiscal_year_configuration: Mapped[FiscalYearConfiguration] = relationship(
        back_populates="tax_slabs"
    )
