"""The API answers only requests addressed to this computer (DNS rebinding)."""

import pytest

from backend.core.hosts import host_name


@pytest.mark.parametrize(
    ("header", "name"),
    [
        ("localhost:8000", "localhost"),
        ("LOCALHOST", "localhost"),
        ("127.0.0.1:5173", "127.0.0.1"),
        ("[::1]:8000", "::1"),
        ("localhost.", "localhost"),
        ("evil.example:8000", "evil.example"),
        ("", ""),
    ],
)
def test_host_name(header, name):
    assert host_name(header) == name


@pytest.mark.parametrize("host", ["localhost:8000", "127.0.0.1:8000", "[::1]:8000", "localhost:5173"])
def test_this_computers_own_names_are_answered(client, host):
    assert client.get("/api/counts", headers={"host": host}).status_code == 200


@pytest.mark.parametrize("host", ["evil.example", "evil.example:8000", "localhost.evil.example", "192.168.1.20:8000"])
def test_any_other_host_is_refused_with_the_specs_shape(client, host):
    r = client.get("/api/counts", headers={"host": host})
    assert r.status_code == 400
    assert r.json() == {"error": {"code": "invalid_host", "fields": {}}}
    # Writes too.
    assert client.post("/api/organizations", json={"name": "X"}, headers={"host": host}).status_code == 400
    assert client.get("/api/counts").json()["organizations"] == 0


def test_the_deployed_address_is_answered(client, monkeypatch):
    assert client.get("/api/counts", headers={"host": "accountable.onrender.com"}).status_code == 400
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    assert client.get("/api/counts", headers={"host": "accountable.onrender.com"}).status_code == 200
    assert client.get("/api/counts", headers={"host": "127.0.0.1"}).status_code == 200
    assert client.get("/api/counts", headers={"host": "other.onrender.com"}).status_code == 400


def test_the_allowed_hosts_setting_widens_the_list(client, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_ALLOWED_HOSTS", "crm.example.com")
    assert client.get("/api/counts", headers={"host": "crm.example.com"}).status_code == 200
    assert client.get("/api/counts", headers={"host": "127.0.0.1"}).status_code == 200
