"""Helpers the CRM's parts share: checking links, the short lists on record pages, and who wrote a record."""

from collections.abc import Iterable

import sqlalchemy as sa
from sqlalchemy.engine import Connection, Row

from backend.core import clock, errors
from backend.core.text import LIKE_ESCAPE, contains_pattern, fold
from backend.core.users import users

from . import rules
from .contacts.schemas import Author, DealSummary
from .tables import deals

OPTIONS_LIMIT = 20


def exists(conn: Connection, table: sa.Table, row_id: int) -> bool:
    return conn.execute(sa.select(table.c.id).where(table.c.id == row_id)).first() is not None


def check_links(conn: Connection, links: dict[str, tuple[sa.Table, int | None]]) -> None:
    """Each linked id that's set must exist, or its field gets ``not_found``."""
    missing = {
        field: errors.NOT_FOUND
        for field, (table, row_id) in links.items()
        if row_id is not None and not exists(conn, table, row_id)
    }
    if missing:
        raise errors.field_errors(missing)


def reject_nulls(sent: dict, fields: Iterable[str]) -> None:
    """In an update, these fields can't be cleared."""
    nulls = {f: errors.REQUIRED for f in fields if f in sent and sent[f] is None}
    if nulls:
        raise errors.field_errors(nulls)


def author_name(column: sa.Column) -> sa.Label:
    """The name of the ``users`` row that ``column`` (``created_by`` or ``updated_by``) points at.

    It's labeled ``<column>_name`` and correlates with the query it's added to.
    """
    return sa.select(users.c.name).where(users.c.id == column).scalar_subquery().label(f"{column.name}_name")


def author_names(table: sa.Table) -> tuple[sa.Label, sa.Label]:
    """The names of who added and who last changed a row of ``table``."""
    return author_name(table.c.created_by), author_name(table.c.updated_by)


def author(row: Row, field: str) -> Author:
    """``created_by`` or ``updated_by`` of a row read with ``author_name``, as ``{ id, name }``."""
    return Author(id=getattr(row, field), name=getattr(row, f"{field}_name"))


def deal_summaries(conn: Connection, *where) -> list[DealSummary]:
    today = clock.today()
    rows = conn.execute(
        sa.select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.close_date)
        .where(*where)
        .order_by(deals.c.close_date, deals.c.id)
    ).all()
    return [
        DealSummary(
            id=r.id,
            name=r.name,
            stage=r.stage,
            value=r.value,
            close_date=r.close_date,
            late=rules.is_late(r.stage, r.close_date, today),
        )
        for r in rows
    ]


def count(conn: Connection, table: sa.Table, *where) -> int:
    return conn.execute(sa.select(sa.func.count()).select_from(table).where(*where)).scalar_one()


def pick_options(conn: Connection, query: sa.Select, table: sa.Table, q: str | None) -> list[Row]:
    """Up to 20 rows of ``query`` whose name holds ``q``, ignoring case and accents.

    ``query`` selects a ``name`` column and is already in order. A picker looks
    for the name only: typing "tech" in the organization picker shouldn't list
    organizations whose industry holds the word. The search text, which starts
    with the folded name, narrows the rows in SQL; the folded name decides.
    """
    folded = fold((q or "").strip())
    if not folded:
        return list(conn.execute(query.limit(OPTIONS_LIMIT)))
    result = conn.execute(query.where(table.c.search_text.like(contains_pattern(folded), escape=LIKE_ESCAPE)))
    picked: list[Row] = []
    for row in result:
        if folded in fold(row.name):
            picked.append(row)
            if len(picked) == OPTIONS_LIMIT:
                break
    result.close()
    return picked
