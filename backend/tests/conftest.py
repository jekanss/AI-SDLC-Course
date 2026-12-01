"""Shared by every backend test.

Each test gets a new database file in ``tmp_path``, brought up to date by the
migrations as in the app, and a clock fixed on Thursday 2026-11-26 in Bogotá.
The clock still moves forward a little on every reading, so times written one
after the other are in order.

Every test runs with local sign-in (decision 20): the Supabase settings are
removed, so nothing can reach Supabase whatever the shell has set. ``client``
is signed in as Sam Taylor, ``client_as(person)`` signs in anyone else, and
``anonymous_client`` isn't signed in.

A test that takes over a second fails (see ``pytest_runtest_makereport``).
"""

import shutil
import time
from datetime import UTC, date, datetime, timedelta
from itertools import count

import pytest
from fastapi.testclient import TestClient

from backend.core import auth, clock, config, db, migrate
from backend.core.text import fold
from backend.core.users import SAMPLE_DATA_USER, Person

# The API answers only requests addressed to this computer (core/hosts.py).
LOCAL = "http://localhost"

# The local test user, and a second person for changes by someone else.
SAM = auth.LOCAL_PERSON
ANA = Person(id="ana-ruiz", name="Ana Ruiz", email="ana@example.com")

TODAY = date(2026, 11, 26)
# 10:00 in Bogotá, which is UTC-5 all year round.
FIXED_UTC = datetime(2026, 11, 26, 15, 0, tzinfo=UTC)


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


# ---------------------------------------------------------------- one second each

SECOND = 1.0
_shared_setup_seconds = pytest.StashKey[float]()
_setup_seconds = pytest.StashKey[float]()


class _SharedFixtureClock:
    """Credits the time spent setting up session- and module-scoped fixtures to the
    test being set up, which is the one that first asks for them.

    It's registered as a plugin rather than written as this conftest's own hooks,
    because pytest calls a conftest's ``pytest_fixture_setup`` only for fixtures of
    nodes under its folder, and a session fixture belongs to the whole session.
    """

    def __init__(self):
        self.item: pytest.Item | None = None
        self.depth = 0

    @pytest.hookimpl(wrapper=True)
    def pytest_runtest_setup(self, item):
        self.item = item
        try:
            return (yield)
        finally:
            self.item = None

    @pytest.hookimpl(wrapper=True)
    def pytest_fixture_setup(self, fixturedef, request):
        if fixturedef.scope == "function":
            return (yield)
        # A shared fixture that needs another is timed once, from the outside.
        self.depth += 1
        start = time.perf_counter()
        try:
            return (yield)
        finally:
            self.depth -= 1
            if self.item is not None and self.depth == 0:
                spent = self.item.stash.get(_shared_setup_seconds, 0.0)
                self.item.stash[_shared_setup_seconds] = spent + time.perf_counter() - start


def pytest_configure(config):
    config.pluginmanager.register(_SharedFixtureClock(), "accountable-shared-fixture-clock")


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item, call):
    """Fails a test whose own setup and run take over a second (CI is much slower)."""
    report = yield
    if report.when == "setup":
        item.stash[_setup_seconds] = report.duration - item.stash.get(_shared_setup_seconds, 0.0)
    elif report.when == "call" and report.passed:
        seconds = item.stash.get(_setup_seconds, 0.0) + report.duration
        if seconds > SECOND:
            report.outcome = "failed"
            report.longrepr = f"The test took {seconds:.2f} s, over the {SECOND:.0f} s every unit test must keep to."
    return report


# ---------------------------------------------------------------- environment

# Settings from the shell that would change what the tests see.
OUTSIDE_SETTINGS = (
    "DATABASE_URL",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "RENDER_EXTERNAL_HOSTNAME",
    "ACCOUNTABLE_ALLOWED_HOSTS",
    "ACCOUNTABLE_SERVE_FRONTEND",
)


@pytest.fixture(autouse=True)
def _test_database(tmp_path, monkeypatch):
    for name in OUTSIDE_SETTINGS:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("ACCOUNTABLE_AUTH", "local")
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


@pytest.fixture(scope="session")
def _migrated_database(tmp_path_factory):
    """An empty database brought up to date once, which each test gets a copy of."""
    path = tmp_path_factory.mktemp("migrated") / "migrated.db"
    patch = pytest.MonkeyPatch()
    patch.setenv("ACCOUNTABLE_TIMEZONE", "America/Bogota")
    patch.setattr(clock, "_utc_now", FakeClock(FIXED_UTC))
    template = db.create_engine(f"sqlite:///{path.as_posix()}")
    try:
        migrate.upgrade(template)
    finally:
        # Closing the last connection folds the WAL into the file, so the file alone is complete.
        template.dispose()
        patch.undo()
    return path


@pytest.fixture
def engine(_test_database, _migrated_database):
    shutil.copyfile(_migrated_database, config.database_path())
    return db.engine()


def bearer(person: Person) -> dict[str, str]:
    """The header that signs ``person`` in, with a token from local sign-in."""
    return {"Authorization": f"Bearer {auth.issue_local_token(person).access_token}"}


@pytest.fixture
def client(engine):
    """Signed in as Sam Taylor, the local test user."""
    from backend.main import app

    with TestClient(app, base_url=LOCAL, headers=bearer(SAM)) as test_client:
        yield test_client


@pytest.fixture
def anonymous_client(engine):
    """Not signed in."""
    from backend.main import app

    return TestClient(app, base_url=LOCAL)


@pytest.fixture
def client_as(engine):
    """``client_as(ANA)``: a client signed in as someone else, on the same database."""
    from backend.main import app

    def make(person: Person) -> TestClient:
        return TestClient(app, base_url=LOCAL, headers=bearer(person))

    return make


# ---------------------------------------------------------------- builders
# Small helpers that write records straight into the database with SQLAlchemy
# Core, for tests that need data without going through the API. Records are
# added by "Sample data" unless the test names ``created_by`` and ``updated_by``.

AUTHORS = {"created_by": SAMPLE_DATA_USER.id, "updated_by": SAMPLE_DATA_USER.id}


def _insert(table, values: dict) -> int:
    from backend.crm import search

    if "created_by" in table.c:
        values = {**AUTHORS, **values}
    if "name_search" in table.c:
        values = {"name_search": fold(values["name"]), **values}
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
