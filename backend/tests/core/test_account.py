"""The routes before the CRM: config, health, local sign-in and me."""

import time

import pytest

LOCAL_USER = {"email": "sam@example.com", "password": "accountable-local"}


def test_config_and_health_answer_without_a_session(anonymous_client):
    assert anonymous_client.get("/api/config").json() == {
        "supabase_url": None,
        "supabase_publishable_key": None,
        "auth": "local",
    }
    assert anonymous_client.get("/api/health").json() == {"status": "ok"}


def test_config_gives_the_browser_only_the_url_and_the_publishable_key(anonymous_client, monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_AUTH")
    monkeypatch.setenv("SUPABASE_URL", "https://abcd.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "the-publishable-key")
    monkeypatch.setenv("DATABASE_URL", "postgresql://postgres:db-password@db.example.com/postgres")
    r = anonymous_client.get("/api/config")
    assert "db-password" not in r.text
    assert r.json() == {
        "supabase_url": "https://abcd.supabase.co",
        "supabase_publishable_key": "the-publishable-key",
        "auth": "supabase",
    }


def test_local_sign_in_gives_a_token_for_sam_taylor(anonymous_client):
    r = anonymous_client.post("/api/auth/local", json=LOCAL_USER)
    assert r.status_code == 200
    session = r.json()
    assert set(session) == {"access_token", "expires_at"}
    assert session["expires_at"] > time.time() + 3600

    me = anonymous_client.get("/api/me", headers={"Authorization": f"Bearer {session['access_token']}"})
    assert me.json() == {"id": "local-sam-taylor", "name": "Sam Taylor", "email": "sam@example.com"}


def test_the_email_ignores_case_and_spaces(anonymous_client):
    r = anonymous_client.post("/api/auth/local", json={**LOCAL_USER, "email": " Sam@Example.com "})
    assert r.status_code == 200


@pytest.mark.parametrize(
    "credentials",
    [
        {**LOCAL_USER, "password": "wrong"},
        {**LOCAL_USER, "password": "accountable-local "},
        {**LOCAL_USER, "email": "ana@example.com"},
        {"email": "", "password": ""},
    ],
)
def test_a_wrong_email_or_password_is_refused(anonymous_client, credentials):
    r = anonymous_client.post("/api/auth/local", json=credentials)
    assert r.status_code == 401
    assert r.json() == {"error": {"code": "invalid_credentials", "fields": {}}}


def test_local_sign_in_doesnt_exist_outside_local_mode(anonymous_client, monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_AUTH")
    r = anonymous_client.post("/api/auth/local", json=LOCAL_USER)
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"


def test_local_sign_in_doesnt_exist_for_a_deployed_address(anonymous_client, monkeypatch):
    # Even if the deployed app were started in local mode by mistake.
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    r = anonymous_client.post("/api/auth/local", json=LOCAL_USER, headers={"host": "accountable.onrender.com"})
    assert r.status_code == 404
    for host in ("127.0.0.1:8000", "[::1]:8000", "localhost:5173"):
        assert anonymous_client.post("/api/auth/local", json=LOCAL_USER, headers={"host": host}).status_code == 200


def test_me_gives_the_signed_in_person(client):
    assert client.get("/api/me").json() == {"id": "local-sam-taylor", "name": "Sam Taylor", "email": "sam@example.com"}


def test_me_needs_a_session(anonymous_client):
    r = anonymous_client.get("/api/me")
    assert r.status_code == 401
    assert r.json() == {"error": {"code": "unauthenticated", "fields": {}}}
