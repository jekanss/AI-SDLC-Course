"""Every error has the spec's shape: { "error": { "code", "fields" } }."""

from fastapi.testclient import TestClient

from backend.core import errors
from backend.main import create_app


def _shape(body: dict) -> bool:
    return set(body) == {"error"} and set(body["error"]) == {"code", "fields"}


def test_every_error_has_the_specs_shape(client):
    responses = [
        client.get("/api/organizations/999"),
        client.get("/api/nothing-here"),
        client.post("/api/organizations", json={}),
        client.get("/api/deals", params={"sort": "bogus"}),
        client.get("/api/organizations/not-a-number"),
        client.put("/api/organizations/1", json={}),
    ]
    for r in responses:
        assert r.status_code in (404, 405, 422)
        assert _shape(r.json()), r.json()
    assert responses[0].json()["error"]["code"] == "not_found"
    assert responses[1].json()["error"]["code"] == "not_found"
    assert responses[2].json() == {"error": {"code": "validation", "fields": {"name": "required"}}}


def test_signed_out_and_wrong_credentials_have_the_specs_shape(anonymous_client):
    signed_out = anonymous_client.get("/api/organizations")
    assert signed_out.status_code == 401
    assert signed_out.json() == {"error": {"code": "unauthenticated", "fields": {}}}
    wrong = anonymous_client.post("/api/auth/local", json={"email": "sam@example.com", "password": "nope"})
    assert wrong.status_code == 401
    assert wrong.json() == {"error": {"code": "invalid_credentials", "fields": {}}}
    assert {"unauthenticated", "invalid_credentials"} <= set(errors.ERROR_CODES)


def test_a_401_from_fastapi_itself_reads_as_unauthenticated(engine):
    from fastapi import HTTPException

    app = create_app()

    @app.get("/api/locked")
    def locked():
        raise HTTPException(status_code=401)

    with TestClient(app, base_url="http://localhost") as client:
        r = client.get("/api/locked")
    assert r.status_code == 401
    assert r.json() == {"error": {"code": "unauthenticated", "fields": {}}}


def test_a_500_gives_no_details(engine, caplog):
    app = create_app()

    @app.get("/api/boom")
    def boom():
        raise RuntimeError("secret internals")

    with TestClient(app, base_url="http://localhost", raise_server_exceptions=False) as client:
        r = client.get("/api/boom")
    assert r.status_code == 500
    assert r.json() == {"error": {"code": "server_error", "fields": {}}}
    assert "secret" not in r.text
    assert "secret internals" in caplog.text  # it's logged


def test_unknown_fields_in_a_request_are_refused(client):
    r = client.post("/api/contacts", json={"name": "Ana", "nickname": "A"})
    assert r.status_code == 422
    assert r.json()["error"]["fields"] == {"nickname": "unknown_field"}


def test_the_frontend_knows_every_code():
    assert set(errors.FIELD_CODES) >= {
        "required",
        "too_long",
        "invalid_email",
        "out_of_range",
        "invalid_choice",
        "not_found",
    }
