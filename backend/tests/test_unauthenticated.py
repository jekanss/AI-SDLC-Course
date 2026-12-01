"""Signed out, every API route refuses (decision 21), so a new route can't be left open by mistake.

The routes come from the OpenAPI schema, so a route added later is checked too.
"""

import re

import pytest

from backend.main import create_app

OPEN_ROUTES = {"/api/config", "/api/health", "/api/auth/local"}


def _routes() -> list[tuple[str, str]]:
    paths = create_app().openapi()["paths"]
    return [(method.upper(), path) for path, operations in paths.items() for method in operations]


def _address(path: str) -> str:
    """``/api/deals/{deal_id}/move`` → ``/api/deals/1/move``."""
    return re.sub(r"\{[^}]+\}", "1", path)


ROUTES = _routes()


def test_the_schema_lists_the_routes_that_need_a_session():
    paths = {path for _, path in ROUTES}
    assert OPEN_ROUTES <= paths
    assert {"/api/me", "/api/organizations", "/api/deals/{deal_id}/move", "/api/dashboard"} <= paths


@pytest.mark.parametrize(("method", "path"), [route for route in ROUTES if route[1] not in OPEN_ROUTES])
def test_every_other_route_refuses_without_a_session(anonymous_client, make_org, make_deal, method, path):
    # Records that exist, so a 401 can't be a 404 in disguise.
    make_org()
    make_deal()
    r = anonymous_client.request(method, _address(path), json={})
    assert r.status_code == 401, f"{method} {path} answered {r.status_code}"
    assert r.json() == {"error": {"code": "unauthenticated", "fields": {}}}


def test_a_wrong_token_is_refused_on_every_route_too(anonymous_client):
    wrong = {"Authorization": "Bearer not.a.token"}
    for method, path in ROUTES:
        if path not in OPEN_ROUTES:
            assert anonymous_client.request(method, _address(path), json={}, headers=wrong).status_code == 401, path


def test_nothing_was_written_by_the_refused_requests(anonymous_client, client):
    for method, path in ROUTES:
        if path not in OPEN_ROUTES and method != "GET":
            anonymous_client.request(method, _address(path), json={"name": "Sneaky"})
    assert client.get("/api/counts").json() == {"organizations": 0, "contacts": 0, "deals": 0, "open_deals": 0}
