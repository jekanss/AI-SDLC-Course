"""On Postgres, changes run one at a time behind one advisory lock (decision 22).

The tests have no Postgres, so the lock's SQL is compiled for the Postgres
dialect and checked, and its place in a transaction is checked on SQLite, with
a stand-in ``pg_advisory_xact_lock`` and every statement recorded.
"""

import types

import pytest
import sqlalchemy as sa
from sqlalchemy import event
from sqlalchemy.dialects import postgresql

from backend.core import db


def test_the_lock_is_postgres_transaction_level_advisory_lock():
    sql = str(db.write_lock().compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
    assert sql == f"SELECT pg_advisory_xact_lock({db.WRITE_LOCK_KEY}) AS pg_advisory_xact_lock_1"


def test_a_postgres_engine_takes_the_lock_and_checks_its_connections():
    # Built with a stand-in driver, since it never connects.
    fake_driver = types.SimpleNamespace(
        paramstyle="format", __version__="1.31.2", Error=Exception, threadsafety=2, apilevel="2.0"
    )
    engine = db.create_engine("postgresql+pg8000://user@localhost/accountable", module=fake_driver)
    assert event.contains(engine, "begin", db._take_write_lock)
    assert not event.contains(engine, "begin", db._on_begin)
    assert engine.pool._pre_ping


def _recording_engine(monkeypatch) -> list[str]:
    """A SQLite engine set up as a Postgres one is, recording the statements it runs."""
    engine = sa.create_engine("sqlite://")
    statements: list[str] = []

    @event.listens_for(engine, "connect")
    def _stand_in(dbapi_connection, _record):
        dbapi_connection.create_function("pg_advisory_xact_lock", 1, lambda _key: None)

    @event.listens_for(engine, "before_cursor_execute")
    def _record(_conn, _cursor, statement, *_args):
        statements.append(statement)

    db._apply_postgres_settings(engine)
    monkeypatch.setattr(db, "engine", lambda: engine)
    return statements


def test_a_transaction_takes_the_lock_before_anything_else(monkeypatch):
    statements = _recording_engine(monkeypatch)
    with db.transaction() as conn:
        conn.execute(sa.select(sa.literal(1)))
    assert "pg_advisory_xact_lock" in statements[0]
    assert "pg_advisory_xact_lock" not in statements[1]


def test_a_read_takes_no_lock(monkeypatch):
    statements = _recording_engine(monkeypatch)
    with db.reading() as conn:
        conn.execute(sa.select(sa.literal(1)))
    assert statements
    assert not any("pg_advisory_xact_lock" in s for s in statements)


def _sqlite_engine(tmp_path):
    engine = db.create_engine(f"sqlite:///{(tmp_path / 'schema.db').as_posix()}")
    with engine.begin() as conn:
        conn.exec_driver_sql("CREATE TABLE parents (id INTEGER PRIMARY KEY)")
        conn.exec_driver_sql(
            "CREATE TABLE children (id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parents(id) ON DELETE CASCADE)"
        )
        conn.exec_driver_sql("INSERT INTO parents VALUES (1)")
        conn.exec_driver_sql("INSERT INTO children VALUES (1, 1)")
    return engine


def test_rebuilding_a_table_in_a_schema_change_keeps_the_rows_pointing_at_it(tmp_path):
    engine = _sqlite_engine(tmp_path)
    try:
        # What Alembic's batch mode does on SQLite.
        with db.schema_change(engine) as conn:
            conn.exec_driver_sql("CREATE TABLE new_parents (id INTEGER PRIMARY KEY, name TEXT)")
            conn.exec_driver_sql("INSERT INTO new_parents (id) SELECT id FROM parents")
            conn.exec_driver_sql("DROP TABLE parents")
            conn.exec_driver_sql("ALTER TABLE new_parents RENAME TO parents")
        with engine.connect() as conn:
            assert conn.exec_driver_sql("SELECT parent_id FROM children").scalar_one() == 1
            assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1
    finally:
        engine.dispose()


def test_a_schema_change_that_breaks_a_foreign_key_is_undone(tmp_path):
    engine = _sqlite_engine(tmp_path)
    try:
        with pytest.raises(RuntimeError, match="foreign keys"), db.schema_change(engine) as conn:
            conn.exec_driver_sql("DELETE FROM parents")
        with engine.connect() as conn:
            assert conn.exec_driver_sql("SELECT count(*) FROM parents").scalar_one() == 1
            assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1
    finally:
        engine.dispose()
