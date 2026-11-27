"""The API. Run from the repo root with ``uv run uvicorn backend.main:app``."""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend.core import db, errors, migrate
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
    app.include_router(crm_router, prefix="/api")
    return app


app = create_app()
