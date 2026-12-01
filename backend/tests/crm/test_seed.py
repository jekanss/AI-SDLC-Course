"""The sample data: repeatable, the right size, covering every case, and consistent."""

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from itertools import pairwise
from typing import NamedTuple

import pytest
import sqlalchemy as sa

from backend.core import clock, db
from backend.core.users import SAMPLE_DATA_USER, remember, users
from backend.crm import rules
from backend.crm.stages import OPEN_STAGES, STAGES, STATUSES
from backend.crm.tables import activities, contacts, deals, organizations, stage_changes
from backend.seed import __main__ as seed_command
from backend.seed.crm import INDUSTRIES
from backend.tests.conftest import ANA, FIXED_UTC, OUTSIDE_SETTINGS, TODAY, FakeClock

TABLES = (organizations, contacts, deals, activities, stage_changes)


def _snapshot() -> dict[str, list[dict]]:
    with db.engine().connect() as conn:
        return {t.name: [dict(r._mapping) for r in conn.execute(sa.select(t).order_by(t.c.id))] for t in TABLES}


def _shift(snapshot, days: int):
    def move(value):
        if isinstance(value, (date, datetime)):
            return value + timedelta(days=days)
        return value

    return {name: [{k: move(v) for k, v in row.items()} for row in rows] for name, rows in snapshot.items()}


def _schema(engine) -> dict[str, tuple]:
    """Each table's columns, indexes, foreign keys and checks, in an order of their own."""
    inspector = sa.inspect(engine)
    return {
        table: (
            [(c["name"], str(c["type"]), c["nullable"]) for c in inspector.get_columns(table)],
            sorted((i["name"], tuple(i["column_names"])) for i in inspector.get_indexes(table)),
            sorted((f["referred_table"], tuple(f["constrained_columns"])) for f in inspector.get_foreign_keys(table)),
            sorted(c["sqltext"] for c in inspector.get_check_constraints(table)),
        )
        for table in inspector.get_table_names()
    }


class SeededOnce(NamedTuple):
    snapshot: dict[str, list[dict]]
    schema: dict[str, tuple]


@pytest.fixture(scope="module")
def _seeded_once(tmp_path_factory) -> SeededOnce:
    """The sample data, seeded once into a brand-new file, for the tests that only read it."""
    path = tmp_path_factory.mktemp("sample") / "sample.db"
    patch = pytest.MonkeyPatch()
    for name in OUTSIDE_SETTINGS:
        patch.delenv(name, raising=False)
    patch.setenv("ACCOUNTABLE_AUTH", "local")
    patch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    patch.setenv("ACCOUNTABLE_TIMEZONE", "America/Bogota")
    patch.setattr(clock, "_utc_now", FakeClock(FIXED_UTC))
    try:
        seed_command.run()
        return SeededOnce(_snapshot(), _schema(db.engine()))
    finally:
        db.dispose_engines()
        patch.undo()


@pytest.fixture
def sample(_seeded_once):
    return _seeded_once.snapshot


def _within(actual: int, expected: float, margin: float = 0.10) -> bool:
    return expected * (1 - margin) <= actual <= expected * (1 + margin)


def test_the_same_records_for_the_same_day(sample, engine, fake_clock):
    fake_clock.move_to(FIXED_UTC)
    seed_command.run()
    assert _snapshot() == sample


def test_a_day_later_every_date_moves_by_one_day(sample, engine, fake_clock):
    fake_clock.move_to(FIXED_UTC + timedelta(days=1))
    assert clock.today() == TODAY + timedelta(days=1)
    seed_command.run()
    assert _snapshot() == _shift(sample, 1)


def test_the_counts(sample):
    assert _within(len(sample["organizations"]), 30)
    assert _within(len(sample["contacts"]), 150)
    assert _within(len(sample["deals"]), 90)
    assert _within(len(sample["activities"]), 400)

    stages = Counter(d["stage"] for d in sample["deals"])
    assert _within(stages["won"], 30)
    assert _within(stages["lost"], 15)
    late = [d for d in sample["deals"] if rules.is_late(d["stage"], d["close_date"], TODAY)]
    assert 4 <= len(late) <= 6

    states = Counter(rules.follow_up_state(a["follow_up_date"], a["done"], TODAY) for a in sample["activities"])
    assert 5 <= states["overdue"] <= 8
    assert 8 <= states["upcoming"] <= 12
    assert 3 <= sum(1 for a in sample["activities"] if a["done"] and a["follow_up_date"]) <= 12

    statuses = Counter(c["status"] for c in sample["contacts"])
    total = len(sample["contacts"])
    assert _within(statuses["lead"], total * 0.5)
    assert _within(statuses["qualified"], total * 0.25)
    assert _within(statuses["customer"], total * 0.25)
    without_org = sum(1 for c in sample["contacts"] if c["organization_id"] is None)
    assert 1 <= without_org <= 10

    assert all(2_000 <= d["value"] <= 250_000 for d in sample["deals"])


def test_every_stage_status_and_industry_appears(sample):
    assert {d["stage"] for d in sample["deals"]} == set(STAGES)
    assert {c["status"] for c in sample["contacts"]} == set(STATUSES)
    assert set(INDUSTRIES) <= {o["industry"] for o in sample["organizations"]}
    assert {a["type"] for a in sample["activities"]} == {"note", "call", "email"}


def test_each_of_the_last_12_months_has_revenue_won(sample):
    won = defaultdict(int)
    lost = Counter()
    for d in sample["deals"]:
        month = d["close_date"].replace(day=1)
        if d["stage"] == "won":
            won[month] += d["value"]
        elif d["stage"] == "lost":
            lost[month] += 1
    months = rules.last_12_months(TODAY)
    assert all(won[m] > 0 for m in months), {m: won[m] for m in months}
    assert sum(1 for m in months if lost[m]) >= 8, "most months have a deal lost"


def test_positions_run_from_zero_in_every_column(sample):
    columns = defaultdict(list)
    for d in sample["deals"]:
        columns[d["stage"]].append(d["position"])
    for stage, positions in columns.items():
        assert sorted(positions) == list(range(len(positions))), stage


def test_every_history_moves_forward_and_is_in_the_past(sample):
    now = clock.now()
    history = defaultdict(list)
    for change in sample["stage_changes"]:
        history[change["deal_id"]].append(change)
    for deal in sample["deals"]:
        moves = sorted(history[deal["id"]], key=lambda c: c["changed_at"])
        if not moves:
            assert deal["stage"] == "new"
            continue
        assert moves[0]["from_stage"] == "new"
        assert moves[-1]["to_stage"] == deal["stage"]
        for before, after in pairwise(moves):
            assert before["to_stage"] == after["from_stage"]
        for move in moves:
            assert STAGES.index(move["to_stage"]) > STAGES.index(move["from_stage"])
            assert deal["created_at"] < move["changed_at"] < now
        if deal["stage"] in ("won", "lost"):
            assert moves[-1]["changed_at"].date() == deal["close_date"]
        assert deal["stage"] not in OPEN_STAGES or deal["created_at"] < now


def test_every_record_has_its_search_text(sample):
    for name in ("organizations", "contacts", "deals"):
        for row in sample[name]:
            assert row["search_text"], (name, row["id"])
    alvaro = next(c for c in sample["contacts"] if c["name"] == "Álvaro Peña")
    assert alvaro["search_text"].startswith("alvaro pena")


def test_an_empty_database_is_brought_up_to_date_and_the_schema_never_changes(_seeded_once, _migrated_database):
    # _seeded_once seeded a file that didn't exist yet.
    assert len(_seeded_once.snapshot["deals"]) > 0
    # Exactly the migrations' schema: seeding adds and removes rows, nothing else.
    migrated = db.create_engine(f"sqlite:///{_migrated_database.as_posix()}")
    try:
        assert _seeded_once.schema == _schema(migrated)
    finally:
        migrated.dispose()


def test_seeding_while_another_connection_is_open(engine, make_org):
    make_org("Replaced by the seed")

    def organization_names(conn) -> list[str]:
        return list(conn.execute(sa.select(organizations.c.name)).scalars())

    # The app reads through db.reading(), which never holds the write lock.
    with db.reading() as reader:
        assert organization_names(reader) == ["Replaced by the seed"]
        seed_command.run()  # replaces every record while the app is reading
        assert organization_names(reader) == ["Replaced by the seed"]
    with engine.connect() as conn:
        names = organization_names(conn)
    assert len(names) == 30
    assert "Replaced by the seed" not in names


def test_if_missing_leaves_an_existing_database_alone(engine, make_org):
    make_org("The only one")
    assert seed_command.run(if_missing=True) is False
    with engine.connect() as conn:
        assert conn.execute(sa.select(organizations.c.name)).scalars().all() == ["The only one"]

    with db.transaction() as conn:
        conn.execute(sa.delete(organizations))
    assert seed_command.run(if_missing=True) is True
    with engine.connect() as conn:
        assert conn.execute(sa.select(sa.func.count()).select_from(organizations)).scalar_one() == 30


def test_every_record_and_activity_is_added_by_sample_data(sample):
    for name in ("organizations", "contacts", "deals", "activities"):
        for row in sample[name]:
            assert (row["created_by"], row["updated_by"]) == ("sample-data", "sample-data"), (name, row["id"])


def test_every_record_has_its_folded_name(sample):
    alvaro = next(c for c in sample["contacts"] if c["name"] == "Álvaro Peña")
    assert alvaro["name_search"] == "alvaro pena"
    for name in ("organizations", "contacts", "deals"):
        assert all(row["name_search"] for row in sample[name]), name


def _users() -> list[tuple[str, str]]:
    with db.engine().connect() as conn:
        return [tuple(r) for r in conn.execute(sa.select(users.c.id, users.c.name).order_by(users.c.id))]


def test_seeding_again_keeps_the_teams_names(engine):
    with db.transaction() as conn:
        remember(conn, ANA)  # as on Ana's first request
    seed_command.run()
    assert _users() == [("ana-ruiz", "Ana Ruiz"), ("sample-data", "Sample data")]


def test_the_sample_datas_author_is_added_again_if_missing(engine):
    with db.transaction() as conn:
        conn.execute(sa.delete(users).where(users.c.id == SAMPLE_DATA_USER.id))
    seed_command.run()
    assert _users() == [("sample-data", "Sample data")]
