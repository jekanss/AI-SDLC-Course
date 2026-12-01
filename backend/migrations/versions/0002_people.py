"""people: the users table, who added and changed each record, and name search

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-01 09:00:00

Records that exist already get the sample data's author, "Sample data", as
both ``created_by`` and ``updated_by``, and their ``name_search`` filled from
their names. Batch mode copies each table on SQLite and alters it in place on
Postgres, so it runs on both.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

import backend.core.db
from backend.core import clock
from backend.core.text import fold

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# The values of backend.core.users.SAMPLE_DATA_USER when this migration was written.
SAMPLE_DATA_ID = "sample-data"
SAMPLE_DATA_NAME = "Sample data"

NAMED_TABLES = ("organizations", "contacts", "deals")
AUTHORED_TABLES = (*NAMED_TABLES, "activities")
AUTHOR_COLUMNS = ("created_by", "updated_by")


def _create_users() -> None:
    users = op.create_table(
        "users",
        sa.Column("id", sa.Text(), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("created_at", backend.core.db.AwareDateTime(), nullable=False),
        sa.Column("updated_at", backend.core.db.AwareDateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
    )
    moment = clock.now()
    op.bulk_insert(
        users,
        [{"id": SAMPLE_DATA_ID, "email": "", "name": SAMPLE_DATA_NAME, "created_at": moment, "updated_at": moment}],
    )


def _add_columns(table: str) -> None:
    """The new columns, with "Sample data" as the author of every record already there."""
    with op.batch_alter_table(table, schema=None) as batch_op:
        for column in AUTHOR_COLUMNS:
            batch_op.add_column(sa.Column(column, sa.Text(), nullable=False, server_default=SAMPLE_DATA_ID))
            batch_op.create_foreign_key(batch_op.f(f"fk_{table}_{column}_users"), "users", [column], ["id"])
            batch_op.create_index(batch_op.f(f"ix_{table}_{column}"), [column], unique=False)
        if table in NAMED_TABLES:
            batch_op.add_column(sa.Column("name_search", sa.Text(), nullable=True))
            batch_op.create_index(batch_op.f(f"ix_{table}_name_search"), ["name_search"], unique=False)


def _fill_name_search(table: str) -> None:
    """Folded in Python, as the app does on every save (decision 12)."""
    records = sa.table(table, sa.column("id", sa.Integer), sa.column("name", sa.Text), sa.column("name_search"))
    conn = op.get_bind()
    rows = conn.execute(sa.select(records.c.id, records.c.name)).all()
    if rows:
        stmt = (
            sa.update(records).where(records.c.id == sa.bindparam("row_id")).values(name_search=sa.bindparam("folded"))
        )
        conn.execute(stmt, [{"row_id": row.id, "folded": fold(row.name)} for row in rows])


def _make_required(table: str) -> None:
    """From now on the server sets every one of them, so none keeps a default."""
    with op.batch_alter_table(table, schema=None) as batch_op:
        for column in AUTHOR_COLUMNS:
            batch_op.alter_column(column, existing_type=sa.Text(), server_default=None, existing_nullable=False)
        if table in NAMED_TABLES:
            batch_op.alter_column("name_search", existing_type=sa.Text(), nullable=False)


def upgrade() -> None:
    _create_users()
    for table in AUTHORED_TABLES:
        _add_columns(table)
        if table in NAMED_TABLES:
            _fill_name_search(table)
        _make_required(table)


def downgrade() -> None:
    for table in reversed(AUTHORED_TABLES):
        with op.batch_alter_table(table, schema=None) as batch_op:
            if table in NAMED_TABLES:
                batch_op.drop_index(batch_op.f(f"ix_{table}_name_search"))
                batch_op.drop_column("name_search")
            for column in reversed(AUTHOR_COLUMNS):
                batch_op.drop_index(batch_op.f(f"ix_{table}_{column}"))
                batch_op.drop_constraint(batch_op.f(f"fk_{table}_{column}_users"), type_="foreignkey")
                batch_op.drop_column(column)
    op.drop_table("users")
