"""The tables, their constraints and how values are stored."""

import re
from datetime import date

import pytest
import sqlalchemy as sa
from sqlalchemy.exc import IntegrityError

from backend.core import clock, db
from backend.crm.tables import activities, contacts, deals, organizations, stage_changes


def test_foreign_keys_are_on_for_every_connection(engine):
    for _ in range(3):
        with engine.connect() as conn:
            assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
            assert conn.exec_driver_sql("PRAGMA journal_mode").scalar() == "wal"
            assert conn.exec_driver_sql("PRAGMA busy_timeout").scalar() == 5000


@pytest.mark.parametrize("target", ["both", "neither"])
def test_an_activity_needs_exactly_one_of_contact_and_deal(target, make_contact, make_deal):
    contact_id, deal_id = make_contact(), make_deal()
    values = {
        "type": "note",
        "description": "x",
        "occurred_on": date(2026, 11, 26),
        "done": False,
        "contact_id": contact_id if target == "both" else None,
        "deal_id": deal_id if target == "both" else None,
        "created_at": clock.now(),
        "updated_at": clock.now(),
    }
    with pytest.raises(IntegrityError):
        with db.transaction() as conn:
            conn.execute(activities.insert().values(values))


def test_deleting_an_organization_keeps_its_contacts_and_deals(make_org, make_contact, make_deal):
    org_id = make_org()
    contact_id = make_contact(organization_id=org_id)
    deal_id = make_deal(organization_id=org_id)
    with db.transaction() as conn:
        conn.execute(sa.delete(organizations).where(organizations.c.id == org_id))
        assert conn.execute(
            sa.select(contacts.c.organization_id).where(contacts.c.id == contact_id)
        ).scalar_one() is None
        assert conn.execute(
            sa.select(deals.c.organization_id).where(deals.c.id == deal_id)
        ).scalar_one() is None


def test_deleting_a_contact_or_a_deal_deletes_its_activities(
    make_contact, make_deal, make_activity, make_stage_change
):
    contact_id = make_contact()
    deal_id = make_deal(contact_id=contact_id)
    make_activity(contact_id=contact_id)
    make_activity(deal_id=deal_id)
    make_stage_change(deal_id, "new", "qualified")
    with db.transaction() as conn:
        conn.execute(sa.delete(contacts).where(contacts.c.id == contact_id))
        assert conn.execute(sa.select(sa.func.count()).select_from(activities)).scalar_one() == 1
        assert conn.execute(sa.select(deals.c.contact_id)).scalar_one() is None
        conn.execute(sa.delete(deals).where(deals.c.id == deal_id))
        assert conn.execute(sa.select(sa.func.count()).select_from(activities)).scalar_one() == 0
        assert conn.execute(sa.select(sa.func.count()).select_from(stage_changes)).scalar_one() == 0


def test_every_index_in_the_spec_exists(engine):
    inspector = sa.inspect(engine)
    indexed = {
        table: {tuple(ix["column_names"]) for ix in inspector.get_indexes(table)}
        for table in ("organizations", "contacts", "deals", "activities", "stage_changes")
    }
    expected = {
        "organizations": {("search_text",)},
        "contacts": {("organization_id",), ("search_text",)},
        "deals": {("organization_id",), ("contact_id",), ("stage", "position"), ("search_text",)},
        "activities": {("contact_id",), ("deal_id",), ("follow_up_date", "done")},
        "stage_changes": {("deal_id",)},
    }
    for table, columns in expected.items():
        assert columns <= indexed[table], table


def test_dates_and_times_are_stored_as_iso_text(make_deal):
    make_deal(close_date=date(2026, 12, 5))
    with db.engine().connect() as conn:
        close, created = conn.exec_driver_sql("SELECT close_date, created_at FROM deals").one()
    assert close == "2026-12-05"
    # The local offset is kept: Bogotá is UTC-5.
    assert re.fullmatch(r"2026-11-26T10:00:00(\.\d+)?-05:00", created), created


def test_a_failed_transaction_leaves_nothing_behind_schema_included(engine, make_org):
    make_org("Kept")
    with pytest.raises(RuntimeError):
        with db.transaction() as conn:
            conn.execute(sa.delete(organizations))
            conn.execute(sa.schema.CreateTable(sa.Table("scratch", sa.MetaData(), sa.Column("x", sa.Integer))))
            raise RuntimeError("something went wrong")
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT name FROM organizations").scalars().all() == ["Kept"]
    assert "scratch" not in sa.inspect(engine).get_table_names()


def test_two_writes_at_the_same_moment_both_succeed(engine, make_org):
    """A write that reads first doesn't fail when another write commits in between.

    The first transaction reads, then waits for the second to read too, then writes
    and commits. With a plain BEGIN the second would then fail with "database is
    locked". With BEGIN IMMEDIATE the second waits for the first, then goes ahead.
    """
    import threading

    org_id = make_org("Acme Labs", notes="0")
    second_has_read = threading.Event()
    failures: list[BaseException] = []

    def add_one(after_read=None) -> None:
        try:
            with db.transaction() as conn:
                notes = conn.execute(
                    sa.select(organizations.c.notes).where(organizations.c.id == org_id)
                ).scalar_one()
                if after_read:
                    after_read()
                conn.execute(
                    sa.update(organizations)
                    .where(organizations.c.id == org_id)
                    .values(notes=str(int(notes) + 1))
                )
        except BaseException as exc:  # noqa: BLE001 - reported by the test
            failures.append(exc)

    # The second write can't read before the first commits, so the first waits a moment only.
    first = threading.Thread(target=add_one, args=(lambda: second_has_read.wait(0.5),))
    second = threading.Thread(target=add_one, args=(second_has_read.set,))
    first.start()
    second.start()
    first.join(10)
    second.join(10)

    assert failures == []
    with db.reading() as conn:
        notes = conn.execute(
            sa.select(organizations.c.notes).where(organizations.c.id == org_id)
        ).scalar_one()
    # Neither write was lost.
    assert notes == "2"


def test_a_read_doesnt_wait_for_a_writer(engine, make_org):
    make_org("Acme Labs")
    with db.transaction() as writer:
        writer.execute(sa.update(organizations).values(notes="changing"))
        with db.reading() as reader:
            assert reader.execute(sa.select(sa.func.count()).select_from(organizations)).scalar_one() == 1
