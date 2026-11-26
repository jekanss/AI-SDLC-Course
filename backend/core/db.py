"""The database: shared metadata, the engine and transactions.

Everything specific to SQLite lives in this file, so moving to Postgres later
means changing only this file and the URL.
"""

from collections.abc import Iterator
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


def is_sqlite(url: str | sa.URL) -> bool:
    return sa.make_url(url).get_backend_name() == "sqlite"


def _apply_sqlite_settings(engine: Engine) -> None:
    """Foreign keys, WAL and a busy timeout on every connection, and real transactions.

    pysqlite doesn't open a transaction before CREATE or DROP, so SQLAlchemy's recipe
    takes over: the driver's own BEGIN is switched off, and SQLAlchemy sends its own.
    Every action, a migration included, is then all or nothing.
    """

    @event.listens_for(engine, "connect")
    def _on_connect(dbapi_connection, _record):
        dbapi_connection.isolation_level = None
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA journal_mode = WAL")
        cursor.execute("PRAGMA busy_timeout = 5000")
        cursor.close()

    @event.listens_for(engine, "begin")
    def _on_begin(conn):
        conn.exec_driver_sql("BEGIN")


def create_engine(url: str, **kwargs) -> Engine:
    eng = sa.create_engine(url, **kwargs)
    if is_sqlite(url):
        _apply_sqlite_settings(eng)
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
def transaction() -> Iterator[Connection]:
    """One transaction: committed at the end, rolled back on any error."""
    with engine().begin() as conn:
        yield conn
