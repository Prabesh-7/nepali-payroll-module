from enum import Enum


class EmploymentType(str, Enum):
    SSF = "ssf"
    NON_SSF = "non_ssf"


class ReimbursementFrequency(str, Enum):
    ONE_TIME = "one_time"
    RECURRING = "recurring"


class FundBasis(str, Enum):
    BASIC = "basic"
    GROSS = "gross"


class PayrollScope(str, Enum):
    ALL = "all"
    SSF = "ssf"
    NON_SSF = "non_ssf"


class PayrollRunStatus(str, Enum):
    DRAFT = "draft"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class PayrollLineType(str, Enum):
    EARNING = "earning"
    DEDUCTION = "deduction"
