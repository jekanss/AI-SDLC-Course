"""Shared by every backend test.

Each test gets a new database file in ``tmp_path``, brought up to date by the
migrations as in the app, and a clock fixed on Thursday 2026-11-26 in Bogotá.
The clock still moves forward a little on every reading, so times written one
after the other are in order.
"""

from datetime import date, datetime, timedelta, timezone
from itertools import count

import pytest
from fastapi.testclient import TestClient

from backend.core import clock, db, migrate

# The API answers only requests addressed to this computer (core/hosts.py).
LOCAL = "http://localhost"

TODAY = date(2026, 11, 26)
# 10:00 in Bogotá, which is UTC-5 all year round.
FIXED_UTC = datetime(2026, 11, 26, 15, 0, tzinfo=timezone.utc)


class FakeClock:
    """A UTC clock that starts at ``start`` and moves 1 ms on each reading."""

    def __init__(self, start: datetime):
        self.start = start
        self._ticks = count()

    def __call__(self) -> datetime:
        return self.start + timedelta(milliseconds=next(self._ticks))

    def move_to(self, start: datetime) -> None:
        self.start = start
        self._ticks = count()


@pytest.fixture(autouse=True)
def _test_database(tmp_path, monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DATABASE_URL", raising=False)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "test.db"))
    yield
    db.dispose_engines()


@pytest.fixture(autouse=True)
def fake_clock(request, monkeypatch):
    """Fixes "today" on 2026-11-26, unless the test is marked ``real_clock``."""
    if request.node.get_closest_marker("real_clock"):
        yield None
        return
    monkeypatch.setenv("ACCOUNTABLE_TIMEZONE", "America/Bogota")
    fake = FakeClock(FIXED_UTC)
    monkeypatch.setattr(clock, "_utc_now", fake)
    yield fake


@pytest.fixture
def engine(_test_database):
    eng = db.engine()
    migrate.upgrade(eng)
    return eng


@pytest.fixture
def client(engine):
    from backend.main import app

    with TestClient(app, base_url=LOCAL) as test_client:
        yield test_client


# ---------------------------------------------------------------- builders
# Small helpers that write records straight into the database with SQLAlchemy
# Core, for tests that need data without going through the API.


def _insert(table, values: dict) -> int:
    from backend.crm import search

    with db.transaction() as conn:
        new_id = conn.execute(table.insert().returning(table.c.id), values).scalar_one()
        kind = {"organizations": "organization_ids", "contacts": "contact_ids", "deals": "deal_ids"}
        if table.name in kind:
            search.refresh(conn, **{kind[table.name]: [new_id]})
    return new_id


@pytest.fixture
def make_org(engine):
    from backend.crm.tables import organizations

    def make(name: str = "Acme Labs", **fields) -> int:
        moment = clock.now()
        values = {"name": name, "search_text": "", "created_at": moment, "updated_at": moment}
        return _insert(organizations, {**values, **fields})

    return make


@pytest.fixture
def make_contact(engine):
    from backend.crm.tables import contacts

    def make(name: str = "Ana Ruiz", **fields) -> int:
        moment = clock.now()
        values = {
            "name": name,
            "status": "lead",
            "search_text": "",
            "created_at": moment,
            "updated_at": moment,
        }
        return _insert(contacts, {**values, **fields})

    return make


@pytest.fixture
def make_deal(engine):
    import sqlalchemy as sa

    from backend.crm.rules import usual_probability
    from backend.crm.tables import deals

    def make(name: str = "Q3 Renewal", stage: str = "new", **fields) -> int:
        moment = fields.pop("created_at", None) or clock.now()
        if "position" not in fields:
            with db.transaction() as conn:
                fields["position"] = conn.execute(
                    sa.select(sa.func.count()).select_from(deals).where(deals.c.stage == stage)
                ).scalar_one()
        values = {
            "name": name,
            "stage": stage,
            "value": 10_000,
            "probability": usual_probability(stage),
            "close_date": TODAY,
            "search_text": "",
            "created_at": moment,
            "updated_at": moment,
        }
        return _insert(deals, {**values, **fields})

    return make


@pytest.fixture
def make_activity(engine):
    from backend.crm.tables import activities

    def make(description: str = "Called about the renewal.", **fields) -> int:
        moment = fields.pop("created_at", None) or clock.now()
        values = {
            "type": "call",
            "description": description,
            "occurred_on": TODAY,
            "done": False,
            "created_at": moment,
            "updated_at": moment,
        }
        return _insert(activities, {**values, **fields})

    return make


@pytest.fixture
def make_stage_change(engine):
    from backend.crm.tables import stage_changes

    def make(deal_id: int, from_stage: str, to_stage: str, changed_at=None) -> int:
        return _insert(
            stage_changes,
            {
                "deal_id": deal_id,
                "from_stage": from_stage,
                "to_stage": to_stage,
                "changed_at": changed_at or clock.now(),
            },
        )

    return make
