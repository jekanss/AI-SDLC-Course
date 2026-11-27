"""The sample data: repeatable, the right size, covering every case, and consistent."""

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

import pytest
import sqlalchemy as sa

from backend.core import clock, db
from backend.crm import rules
from backend.crm.stages import OPEN_STAGES, STAGES, STATUSES
from backend.crm.tables import activities, contacts, deals, organizations, stage_changes
from backend.seed import __main__ as seed_command
from backend.seed.crm import INDUSTRIES
from backend.tests.conftest import FIXED_UTC, TODAY

TABLES = (organizations, contacts, deals, activities, stage_changes)


def _snapshot() -> dict[str, list[dict]]:
    with db.engine().connect() as conn:
        return {
            t.name: [dict(r._mapping) for r in conn.execute(sa.select(t).order_by(t.c.id))]
            for t in TABLES
        }


def _shift(snapshot, days: int):
    def move(value):
        if isinstance(value, (date, datetime)):
            return value + timedelta(days=days)
        return value

    return {name: [{k: move(v) for k, v in row.items()} for row in rows] for name, rows in snapshot.items()}


@pytest.fixture
def sample(engine):
    seed_command.run()
    return _snapshot()


def _within(actual: int, expected: int, margin: float = 0.10) -> bool:
    return expected * (1 - margin) <= actual <= expected * (1 + margin)


def test_the_same_records_for_the_same_day(sample, monkeypatch, tmp_path, fake_clock):
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "again.db"))
    fake_clock.move_to(FIXED_UTC)
    seed_command.run()
    assert _snapshot() == sample


def test_a_day_later_every_date_moves_by_one_day(sample, monkeypatch, tmp_path, fake_clock):
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "tomorrow.db"))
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

    states = Counter(
        rules.follow_up_state(a["follow_up_date"], a["done"], TODAY) for a in sample["activities"]
    )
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
        for before, after in zip(moves, moves[1:]):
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


def test_an_empty_database_is_brought_up_to_date_and_the_schema_never_changes(
    monkeypatch, tmp_path
):
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "brand-new.db"))
    seed_command.run()
    with db.engine().connect() as conn:
        schema = conn.exec_driver_sql("SELECT type, name, sql FROM sqlite_master ORDER BY name").all()
        assert conn.execute(sa.select(sa.func.count()).select_from(deals)).scalar_one() > 0
    seed_command.run()
    with db.engine().connect() as conn:
        assert conn.exec_driver_sql("SELECT type, name, sql FROM sqlite_master ORDER BY name").all() == schema


def test_seeding_while_another_connection_is_open(engine):
    seed_command.run()
    # The app reads through db.reading(), which never holds the write lock.
    with db.reading() as reader:
        before = reader.execute(sa.select(sa.func.count()).select_from(contacts)).scalar_one()
        seed_command.run()  # the app is reading at the same time
        assert reader.execute(sa.select(sa.func.count()).select_from(contacts)).scalar_one() == before
    with engine.connect() as conn:
        assert conn.execute(sa.select(sa.func.count()).select_from(contacts)).scalar_one() == before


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

