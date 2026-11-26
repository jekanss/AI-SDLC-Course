"""The committed openapi.json matches the app, and every route declares its response."""

from fastapi.routing import APIRoute

from backend import openapi
from backend.main import create_app


def test_the_committed_schema_matches_the_app():
    committed = openapi.OPENAPI_PATH.read_text(encoding="utf-8").replace("\r\n", "\n")
    assert committed == openapi.schema_text(), (
        "openapi.json is out of date: run `npm run api:types`"
    )


def test_every_route_has_a_response_model():
    app = create_app()
    missing = [
        f"{sorted(route.methods)} {route.path}"
        for route in app.routes
        if isinstance(route, APIRoute)
        and route.response_model is None
        and route.status_code != 204
    ]
    assert missing == []
