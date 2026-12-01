"""The database: shared metadata, the engine and transactions.

The team's database is Postgres on Supabase; the tests and ``npm run dev:local``
use SQLite. Everything specific to either one lives in this file, apart from the
text sort order in ``listing.py``.
"""

from collections.abc import Generator
from contextlib import contextmanager
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy import event
from sqlalchemy.engine import Connection, Engine

from . import config

# Every constraint gets a name, which Alembic's batch mode needs on SQLite.
NAMING_CONVENTION = {
    "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

metadata = sa.MetaData(naming_convention=NAMING_CONVENTION)


class AwareDateTime(sa.types.TypeDecorator):
    """A moment with its offset: ISO 8601 text on SQLite, ``timestamptz`` on Postgres."""

    impl = sa.String(40)
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "sqlite":
            return dialect.type_descriptor(sa.String(40))
        return dialect.type_descriptor(sa.DateTime(timezone=True))

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if not isinstance(value, datetime) or value.tzinfo is None:
            raise ValueError("AwareDateTime needs a datetime with its offset")
        return value.isoformat() if dialect.name == "sqlite" else value

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return datetime.fromisoformat(value) if isinstance(value, str) else value


# The execution option that marks a read-only transaction.
_READ_ONLY = "accountable_read_only"


def is_sqlite(url: str | sa.URL) -> bool:
    return sa.make_url(url).get_backend_name() == "sqlite"


def _on_connect(dbapi_connection, _record) -> None:
    dbapi_connection.isolation_level = None
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON")
    cursor.execute("PRAGMA journal_mode = WAL")
    cursor.execute("PRAGMA busy_timeout = 5000")
    cursor.close()


def _on_begin(conn: Connection) -> None:
    read_only = conn.get_execution_options().get(_READ_ONLY, False)
    conn.exec_driver_sql("BEGIN" if read_only else "BEGIN IMMEDIATE")


def _apply_sqlite_settings(engine: Engine) -> None:
    """Foreign keys, WAL and a busy timeout on every connection, and real transactions.

    pysqlite doesn't open a transaction before CREATE or DROP, so SQLAlchemy's recipe
    takes over: the driver's own BEGIN is switched off, and SQLAlchemy sends its own.
    Every action, a migration included, is then all or nothing.

    A transaction that may write begins with ``BEGIN IMMEDIATE``, which takes the
    write lock at once, waiting up to the busy timeout for another writer to finish.
    With a plain ``BEGIN``, a write that follows a read fails straight away with
    "database is locked" when another writer has committed in between, because in
    WAL mode the busy timeout doesn't cover that case. Reads (``reading()``) begin
    with a plain ``BEGIN``, so they never wait for a writer.
    """
    event.listen(engine, "connect", _on_connect)
    event.listen(engine, "begin", _on_begin)


# The one advisory lock every change on Postgres takes (decision 22). Any fixed
# number works, as long as nothing else on the database uses the same one.
WRITE_LOCK_KEY = 20261126


def write_lock() -> sa.Select:
    """Postgres's transaction-level advisory lock, released when the transaction ends."""
    return sa.select(sa.func.pg_advisory_xact_lock(WRITE_LOCK_KEY))


def _take_write_lock(conn: Connection) -> None:
    if not conn.get_execution_options().get(_READ_ONLY, False):
        conn.execute(write_lock())


def _apply_postgres_settings(engine: Engine) -> None:
    """Changes one at a time, as on SQLite: each transaction that may write takes
    the same advisory lock before anything else, so a second change waits for
    the first to commit. Reads (``reading()``) take no lock and never wait.
    """
    event.listen(engine, "begin", _take_write_lock)


def create_engine(url: str, **kwargs) -> Engine:
    if is_sqlite(url):
        eng = sa.create_engine(url, **kwargs)
        _apply_sqlite_settings(eng)
        return eng
    # Supabase's pooler closes idle connections, so each one is checked before use.
    eng = sa.create_engine(url, pool_pre_ping=True, **kwargs)
    _apply_postgres_settings(eng)
    return eng


_engines: dict[str, Engine] = {}


def engine() -> Engine:
    """The engine for the configured URL, made once and reused."""
    url = config.database_url()
    eng = _engines.get(url)
    if eng is None:
        eng = _engines[url] = create_engine(url)
    return eng


def dispose_engines() -> None:
    """Close every pooled connection, so the files can be deleted (Windows)."""
    for eng in _engines.values():
        eng.dispose()
    _engines.clear()


@contextmanager
def transaction() -> Generator[Connection]:
    """One transaction that may write: committed at the end, rolled back on any error.

    It holds the write lock from the start, so two writes never trip over each
    other (see ``_apply_sqlite_settings`` and ``_apply_postgres_settings``).
    """
    with engine().begin() as conn:
        yield conn


@contextmanager
def reading() -> Generator[Connection]:
    """One transaction that only reads, so it never waits for a writer."""
    with engine().connect() as conn:
        conn.execution_options(**{_READ_ONLY: True})
        with conn.begin():
            yield conn


def _sqlite_foreign_keys(conn: Connection, on: bool) -> None:
    # Straight to the driver, so it runs outside any transaction: inside one, SQLite ignores it.
    cursor = conn.connection.cursor()
    cursor.execute(f"PRAGMA foreign_keys = {'ON' if on else 'OFF'}")
    cursor.close()


@contextmanager
def schema_change(eng: Engine) -> Generator[Connection]:
    """One transaction that changes the schema, such as running the migrations.

    On SQLite, changing a table means copying it and dropping the old one, and
    dropping a table with foreign keys on first deletes its rows, which would
    delete or unlink every row that points at them. So foreign keys are off while
    the schema changes, as SQLite's own instructions for altering a table say,
    and every one is checked before the transaction commits.
    """
    with eng.connect() as conn:
        sqlite = is_sqlite(eng.url)
        if sqlite:
            _sqlite_foreign_keys(conn, on=False)
        try:
            with conn.begin():
                yield conn
                if sqlite:
                    broken = conn.exec_driver_sql("PRAGMA foreign_key_check").all()
                    if broken:
                        raise RuntimeError(f"The schema change would break foreign keys: {broken}")
        finally:
            if sqlite:
                _sqlite_foreign_keys(conn, on=True)
