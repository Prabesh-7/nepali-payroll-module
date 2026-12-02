from fastapi import APIRouter

from app.api.employees import router as employees_router

router = APIRouter(prefix="/api")
router.include_router(employees_router)

__all__ = ["router"]