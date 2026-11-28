"""Alembic's setup.

The URL comes from backend/core/config.py. Every area's tables.py is imported
here, so autogenerate sees every table. ``render_as_batch`` lets SQLite change
a table, by copying it.
"""

from alembic import context

from backend.core import config as app_config
from backend.core import db

# Every area's tables are defined on this metadata, so autogenerate sees them all.
from backend.crm.tables import metadata as target_metadata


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
