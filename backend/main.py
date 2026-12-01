"""The API. Run from the repo root with ``uv run uvicorn backend.main:app``."""

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI

from backend.core import config, db, errors, frontend, migrate
from backend.core.account import router as account_router
from backend.core.auth import current_person
from backend.core.hosts import AllowedHostsOnly
from backend.core.schemas import ErrorBody
from backend.crm.router import router as crm_router


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    # Bring the database up to date. The API never seeds: scripts/dev.mjs does.
    migrate.upgrade(db.engine())
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="Accountable",
        version="0.1.0",
        lifespan=_lifespan,
        responses={
            404: {"model": ErrorBody, "description": "Not found"},
            422: {"model": ErrorBody, "description": "Field errors"},
            500: {"model": ErrorBody, "description": "Unexpected error"},
        },
    )
    errors.add_handlers(app)
    app.add_middleware(AllowedHostsOnly)
    # config, health and local sign-in answer without a session; the account router checks it for me.
    app.include_router(account_router, prefix="/api")
    # Every CRM route needs a session (decision 21).
    app.include_router(
        crm_router,
        prefix="/api",
        dependencies=[Depends(current_person)],
        responses={401: {"model": ErrorBody, "description": "Signed out"}},
    )
    # Last, so it never hides an API route.
    if config.serve_frontend():
        frontend.serve(app)
    return app


app = create_app()
