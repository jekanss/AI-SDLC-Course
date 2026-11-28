"""The migrations build exactly the schema in tables.py, and running them again changes nothing."""

import types

import sqlalchemy as sa
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import event

from backend.core import db, migrate
from backend.crm.tables import metadata
from backend.seed import __main__ as seed_command

TABLES = ("organizations", "contacts", "deals", "activities", "stage_changes")


def _diff(engine) -> list:
    with engine.connect() as conn:
        context = MigrationContext.configure(conn, opts={"compare_type": True})
        return compare_metadata(context, metadata)


def _counts(engine) -> dict[str, int]:
    with engine.connect() as conn:
        return {
            name: conn.execute(sa.select(sa.func.count()).select_from(sa.table(name))).scalar_one() for name in TABLES
        }


def test_an_empty_database_brought_up_to_date_matches_tables_py(engine):
    assert _diff(engine) == []


def test_running_the_migrations_again_keeps_every_record(engine):
    seed_command.run()
    before = _counts(engine)
    with engine.connect() as conn:
        version = conn.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one()
    assert before["deals"] > 0

    migrate.upgrade(engine)

    assert _counts(engine) == before
    with engine.connect() as conn:
        assert conn.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one() == version
    assert _diff(engine) == []


def test_sqlite_settings_are_applied_only_to_a_sqlite_url():
    sqlite_engine = db.create_engine("sqlite://")
    assert event.contains(sqlite_engine, "begin", db._on_begin)
    assert event.contains(sqlite_engine, "connect", db._on_connect)

    # A Postgres engine, built without its driver, gets none of them.
    fake_driver = types.SimpleNamespace(
        paramstyle="format", __version__="1.31.2", Error=Exception, threadsafety=2, apilevel="2.0"
    )
    postgres = db.create_engine("postgresql+pg8000://user@localhost/accountable", module=fake_driver)
    assert not event.contains(postgres, "begin", db._on_begin)
    assert not event.contains(postgres, "connect", db._on_connect)
    assert db.is_sqlite("sqlite:///x.db") and not db.is_sqlite("postgresql://u@h/db")
