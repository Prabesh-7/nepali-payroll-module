from decimal import Decimal

from pydantic import Field, model_validator

from app.models.enums import FundBasis
from app.schemas.base import Schema


class TaxSlabInput(Schema):
    bracket_order: int = Field(ge=1)
    upper_limit: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    rate: Decimal = Field(ge=0, le=1, max_digits=7, decimal_places=6)


class TaxSlabRead(TaxSlabInput):
    id: int
    fiscal_year: str


class FiscalYearConfigurationRules(Schema):
    employee_ssf_rate: Decimal = Field(default=Decimal("0.11"), ge=0, le=1, max_digits=7, decimal_places=6)
    employer_ssf_rate: Decimal = Field(default=Decimal("0.20"), ge=0, le=1, max_digits=7, decimal_places=6)
    security_fund_rate: Decimal = Field(default=Decimal("0.00"), ge=0, le=1, max_digits=7, decimal_places=6)
    ssf_tax_exemption_cap: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    security_fund_basis: FundBasis = FundBasis.BASIC
    tax_slabs: list[TaxSlabInput] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_ordered_slabs(self) -> "FiscalYearConfigurationRules":
        slabs = sorted(self.tax_slabs, key=lambda slab: slab.bracket_order)
        if [slab.bracket_order for slab in slabs] != list(range(1, len(slabs) + 1)):
            raise ValueError("Tax slab order must be consecutive and start at 1")
        if slabs[-1].upper_limit is not None:
            raise ValueError("The final tax slab must have no upper limit")
        if any(slab.upper_limit is None for slab in slabs[:-1]):
            raise ValueError("Only the final tax slab may have no upper limit")
        limits = [slab.upper_limit for slab in slabs[:-1]]
        if any(current <= previous for previous, current in zip(limits, limits[1:])):
            raise ValueError("Tax slab limits must increase strictly")
        return self


class FiscalYearConfigurationCreate(FiscalYearConfigurationRules):
    fiscal_year: str = Field(min_length=4, max_length=16)


class FiscalYearConfigurationUpdate(FiscalYearConfigurationRules):
    employee_ssf_rate: Decimal = Field(ge=0, le=1, max_digits=7, decimal_places=6)
    employer_ssf_rate: Decimal = Field(ge=0, le=1, max_digits=7, decimal_places=6)
    security_fund_rate: Decimal = Field(ge=0, le=1, max_digits=7, decimal_places=6)
    security_fund_basis: FundBasis
    tax_slabs: list[TaxSlabInput] = Field(min_length=1)


class FiscalYearConfigurationRead(Schema):
    fiscal_year: str
    employee_ssf_rate: Decimal
    employer_ssf_rate: Decimal
    security_fund_rate: Decimal
    ssf_tax_exemption_cap: Decimal | None
    security_fund_basis: FundBasis
    tax_slabs: list[TaxSlabRead] = Field(default_factory=list)
