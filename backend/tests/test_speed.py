"""Every endpoint answers within 200 ms on the first year's volume (decision 13).

The large data set (1,000 contacts, 300 deals and about 2,000 activities) is
built once per test session. Each figure is the median of five calls.
"""

import statistics
import time

import pytest
from fastapi.testclient import TestClient

from backend.core import clock, db
from backend.seed import __main__ as seed_command
from backend.tests.conftest import FIXED_UTC, OUTSIDE_SETTINGS, SAM, FakeClock, bearer

LIMIT_MS = 200


@pytest.fixture(scope="session")
def large_db(tmp_path_factory):
    path = tmp_path_factory.mktemp("speed") / "large.db"
    patch = pytest.MonkeyPatch()
    # Session fixtures run before conftest's per-test ones, so the shell's settings go here too.
    for name in OUTSIDE_SETTINGS:
        patch.delenv(name, raising=False)
    patch.setenv("ACCOUNTABLE_AUTH", "local")
    patch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    patch.setenv("ACCOUNTABLE_TIMEZONE", "America/Bogota")
    patch.setattr(clock, "_utc_now", FakeClock(FIXED_UTC))
    try:
        seed_command.run(size="large")
        # Loads the app once here, so the first test doesn't pay for it.
        from backend.main import app

        with TestClient(app, base_url="http://localhost"):
            pass
    finally:
        db.dispose_engines()
        patch.undo()
    return path


@pytest.fixture
def speed_client(large_db, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(large_db))
    from backend.main import app

    with TestClient(app, base_url="http://localhost", headers=bearer(SAM)) as client:
        yield client


def _median_ms(call) -> float:
    call()  # warm up
    times = []
    for _ in range(5):
        start = time.perf_counter()
        response = call()
        times.append((time.perf_counter() - start) * 1000)
        assert response.status_code < 400, response.text
    return statistics.median(times)


def test_the_large_set_has_the_first_years_volume(speed_client):
    counts = speed_client.get("/api/counts").json()
    assert counts["contacts"] == 1000
    assert counts["deals"] == 300


LISTS = {
    "organizations": ["name", "industry", "website", "contacts", "deals"],
    "contacts": ["name", "job_title", "organization", "email", "phone", "status"],
    "deals": ["name", "organization", "contact", "stage", "value", "probability", "close_date"],
}


@pytest.mark.parametrize(("kind", "sort"), [(kind, sort) for kind, sorts in LISTS.items() for sort in sorts])
def test_the_lists_sorted_by_each_key(speed_client, kind, sort):
    for direction in ("asc", "desc"):
        params = {"sort": sort, "dir": direction, "page": 3}
        ms = _median_ms(lambda params=params: speed_client.get(f"/api/{kind}", params=params))
        assert ms < LIMIT_MS, f"{kind} by {sort} {direction}: {ms:.0f} ms"


@pytest.mark.parametrize("kind", list(LISTS))
def test_the_lists_searched(speed_client, kind):
    ms = _median_ms(lambda: speed_client.get(f"/api/{kind}", params={"q": "an", "sort": "name"}))
    assert ms < LIMIT_MS, f"{kind} searched: {ms:.0f} ms"
    ms = _median_ms(lambda: speed_client.get("/api/contacts", params={"q": "a", "status": "lead"}))
    assert ms < LIMIT_MS


@pytest.mark.parametrize(
    "path",
    [
        "/api/organizations/1",
        "/api/contacts/1",
        "/api/deals/1",
        "/api/contacts/1/timeline",
        "/api/deals/1/timeline",
        "/api/organizations/options?q=a",
        "/api/contacts/options?q=a",
        "/api/deals/options?q=a",
        "/api/organizations/industries",
        "/api/pipeline",
        "/api/dashboard",
        "/api/counts",
    ],
)
def test_the_details_timelines_options_pipeline_dashboard_and_counts(speed_client, path):
    ms = _median_ms(lambda: speed_client.get(path))
    assert ms < LIMIT_MS, f"{path}: {ms:.0f} ms"


def test_a_move(speed_client):
    board = speed_client.get("/api/pipeline").json()
    card = board["columns"][2]["cards"][0]["id"]
    targets = iter([("negotiation", 3), ("proposal", 0)] * 4)

    def move():
        stage, index = next(targets)
        return speed_client.post(f"/api/deals/{card}/move", json={"stage": stage, "index": index})

    ms = _median_ms(move)
    assert ms < LIMIT_MS, f"move: {ms:.0f} ms"
