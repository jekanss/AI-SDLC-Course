"""Alembic's setup.

The URL comes from backend/core/config.py. The users table and every area's
tables.py are imported here, so autogenerate sees every table. ``render_as_batch`` lets SQLite change
a table, by copying it.
"""

from alembic import context

from backend.core import config as app_config
from backend.core import db, users
from backend.crm import tables

# Every table is defined on core.db's metadata: importing these modules puts them there.
TABLE_MODULES = (users, tables)
target_metadata = db.metadata


def _run(connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        render_as_batch=True,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connection = context.config.attributes.get("connection")
    if connection is not None:
        # Called from backend/core/migrate.py, inside its transaction.
        _run(connection)
        return
    # Called from the alembic command line.
    engine = db.create_engine(app_config.database_url())
    try:
        with engine.begin() as conn:
            _run(conn)
    finally:
        engine.dispose()


if context.is_offline_mode():
    raise SystemExit("Offline migrations aren't used in this project.")
run_migrations_online()
