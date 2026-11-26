from fastapi import APIRouter

from backend.core import db

from . import service
from .schemas import Dashboard

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard() -> Dashboard:
    """Every figure on the dashboard, in one call."""
    with db.transaction() as conn:
        return service.dashboard(conn)
