"""The committed openapi.json matches the app, and every route declares its response."""

import pytest
from fastapi.routing import APIRoute

from backend import openapi
from backend.main import create_app


@pytest.fixture(scope="module")
def app_schema() -> str:
    """Building the app's schema takes most of a second with coverage on, so it's built once."""
    return openapi.schema_text()


def test_the_committed_schema_matches_the_app(app_schema):
    committed = openapi.OPENAPI_PATH.read_text(encoding="utf-8").replace("\r\n", "\n")
    assert committed == app_schema, "openapi.json is out of date: run `npm run api:types`"


def test_every_route_has_a_response_model():
    app = create_app()
    missing = [
        f"{sorted(route.methods or ())} {route.path}"
        for route in app.routes
        if isinstance(route, APIRoute) and route.response_model is None and route.status_code != 204
    ]
    assert missing == []
