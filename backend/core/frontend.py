"""Serves the built frontend from the API's own server, as Render runs it.

With ``ACCOUNTABLE_SERVE_FRONTEND=1`` (``npm start`` and ``render.yaml``), every
address outside ``/api`` answers its file in ``frontend/dist``, or ``index.html``
when there's no such file, so a refresh works on any of the app's own pages,
such as ``/deals/12``. An unknown address under ``/api`` still answers the API's
404.
"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException
from starlette.responses import Response
from starlette.types import Scope

from .config import REPO_ROOT

DIST = REPO_ROOT / "frontend" / "dist"


def _is_api(path: str) -> bool:
    # StaticFiles gives the path with the system's separator: a backslash on Windows.
    return path.replace("\\", "/").split("/", 1)[0] == "api"


class _SinglePageApp(StaticFiles):
    """Static files, with ``index.html`` for any address that isn't one."""

    async def get_response(self, path: str, scope: Scope) -> Response:
        if _is_api(path):
            raise HTTPException(status_code=404)
        try:
            return await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code != 404:
                raise
            return await super().get_response("index.html", scope)


def serve(app: FastAPI, directory: Path | None = None) -> None:
    """Mounts the built frontend at ``/``. Mount it last, after every API route."""
    app.mount("/", _SinglePageApp(directory=directory or DIST), name="frontend")
