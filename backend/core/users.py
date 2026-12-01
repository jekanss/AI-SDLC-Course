"""The people who sign in, kept in the ``users`` table (decision 19).

The browser holds only Supabase's publishable key, so the backend can't ask
Supabase for the team's names. Each token carries the person's id, email and
name instead, and ``remember`` keeps a row for them, which records point at
with ``created_by`` and ``updated_by``. Rows are never deleted, so a record
keeps its author's name after they leave the team.
"""

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from . import clock
from .db import AwareDateTime, metadata
from .schemas import Model

users = sa.Table(
    "users",
    metadata,
    # The Supabase user's id, or SAMPLE_DATA_USER's.
    sa.Column("id", sa.Text, primary_key=True),
    sa.Column("email", sa.Text, nullable=False),
    sa.Column("name", sa.Text, nullable=False),
    sa.Column("created_at", AwareDateTime(), nullable=False),
    sa.Column("updated_at", AwareDateTime(), nullable=False),
)


class Person(Model):
    """Someone on the team, as their token gives them."""

    id: str
    name: str
    email: str


# The sample data's author: a row of its own that nobody can sign in as.
# Migration 0002 adds it, with these same values.
SAMPLE_DATA_USER = Person(id="sample-data", name="Sample data", email="")


def is_remembered(conn: Connection, person: Person) -> bool:
    """Whether ``person`` has a row with their current name and email."""
    row = conn.execute(sa.select(users.c.name, users.c.email).where(users.c.id == person.id)).first()
    return row is not None and (row.name, row.email) == (person.name, person.email)


def remember(conn: Connection, person: Person) -> None:
    """Adds the person's row, or updates it when their name or email changed.

    It writes nothing when the row is already up to date.
    """
    if is_remembered(conn, person):
        return
    moment = clock.now()
    exists = conn.execute(sa.select(users.c.id).where(users.c.id == person.id)).first() is not None
    if exists:
        conn.execute(
            sa.update(users)
            .where(users.c.id == person.id)
            .values(name=person.name, email=person.email, updated_at=moment)
        )
    else:
        conn.execute(
            users.insert().values(
                id=person.id, name=person.name, email=person.email, created_at=moment, updated_at=moment
            )
        )
