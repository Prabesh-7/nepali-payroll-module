from fastapi import APIRouter

from app.api.compensation import router as compensation_router
from app.api.configurations import router as configurations_router
from app.api.employees import router as employees_router
from app.api.payroll import router as payroll_router

router = APIRouter(prefix="/api")
router.include_router(employees_router)
router.include_router(compensation_router)
router.include_router(configurations_router)
router.include_router(payroll_router)

__all__ = ["router"]