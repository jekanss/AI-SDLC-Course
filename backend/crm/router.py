"""Gathers the routers of the CRM's parts into one, which main.py mounts under /api."""

from fastapi import APIRouter

from .activities.router import router as activities_router
from .contacts.router import router as contacts_router
from .counts.router import router as counts_router
from .dashboard.router import router as dashboard_router
from .deals.router import router as deals_router
from .organizations.router import router as organizations_router
from .pipeline.router import router as pipeline_router

router = APIRouter()
for part in (
    organizations_router,
    contacts_router,
    deals_router,
    activities_router,
    pipeline_router,
    dashboard_router,
    counts_router,
):
    router.include_router(part)
