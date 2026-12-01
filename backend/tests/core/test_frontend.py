"""With ACCOUNTABLE_SERVE_FRONTEND=1, the API's server also serves the built frontend."""

import pytest
from fastapi.testclient import TestClient

from backend.core import frontend
from backend.main import create_app
from backend.tests.conftest import LOCAL, SAM, bearer

INDEX = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def dist(tmp_path, monkeypatch):
    """A built frontend: index.html and one asset."""
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(INDEX, encoding="utf-8")
    (folder / "assets" / "app-1a2b.js").write_text("console.log('app')", encoding="utf-8")
    monkeypatch.setattr(frontend, "DIST", folder)
    return folder


@pytest.fixture
def served(engine, dist, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_SERVE_FRONTEND", "1")
    return TestClient(create_app(), base_url=LOCAL)


@pytest.mark.parametrize("address", ["/", "/deals/12", "/contacts?q=ana&page=2", "/no/such/page"])
def test_the_apps_own_addresses_answer_index_html(served, address):
    r = served.get(address)
    assert r.status_code == 200
    assert r.text == INDEX
    assert r.headers["content-type"].startswith("text/html")


def test_a_file_answers_itself(served):
    r = served.get("/assets/app-1a2b.js")
    assert r.status_code == 200
    assert r.text == "console.log('app')"


@pytest.mark.parametrize("address", ["/api/nothing", "/api", "/api/organizations/1/nothing"])
def test_an_unknown_api_address_still_answers_the_apis_404(served, address):
    r = served.get(address, headers=bearer(SAM))
    assert r.status_code == 404
    assert r.json() == {"error": {"code": "not_found", "fields": {}}}


def test_the_api_still_answers_and_still_needs_a_session(served):
    assert served.get("/api/health").json() == {"status": "ok"}
    assert served.get("/api/counts").status_code == 401
    assert served.get("/api/counts", headers=bearer(SAM)).status_code == 200


def test_the_host_check_covers_the_frontend_too(served):
    assert served.get("/", headers={"host": "evil.example"}).status_code == 400


def test_without_the_setting_no_frontend_is_served(engine, dist):
    client = TestClient(create_app(), base_url=LOCAL)
    r = client.get("/")
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"
