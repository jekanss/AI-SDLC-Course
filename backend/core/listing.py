"""Search, sorting and paging, for any table.

- Search looks for the folded text anywhere in a table's ``search_text``.
- Each table offers only its own sort keys, and sorting always ends with the
  id, so pages never overlap.
- Text sorts by ``lower()``, character by character (``SortableText``), the
  same on SQLite and Postgres.
- Empty values come last in both directions.
- A page number is clamped between the first and the last page.
"""

import math
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

import sqlalchemy as sa
from sqlalchemy.engine import Connection, Row
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.sql.elements import ColumnElement
from sqlalchemy.sql.functions import FunctionElement

from .text import LIKE_ESCAPE, contains_pattern, fold

PAGE_SIZE = 25

Direction = Literal["asc", "desc"]


class SortableText(FunctionElement):
    """Text that sorts character by character: as it is on SQLite, and with
    ``COLLATE "C"`` on Postgres, whose usual collation would put "Álvaro" among
    the A's instead of after Z as SQLite does."""

    type = sa.Text()
    inherit_cache = True


@compiles(SortableText)
def _sortable_text(element, compiler, **kw) -> str:
    return compiler.process(element.clauses, **kw)


@compiles(SortableText, "postgresql")
def _sortable_text_on_postgres(element, compiler, **kw) -> str:
    (text,) = element.clauses
    return compiler.process(sa.collate(text, "C"), **kw)


@dataclass(frozen=True)
class SortKey:
    """How one sort key orders rows.

    ``kind`` is "text" (case ignored), "number" (numbers and dates), or
    "ordered", where ``order`` gives the values in their meaningful order, such
    as the stages.
    """

    expr: ColumnElement
    kind: Literal["text", "number", "ordered"] = "number"
    order: Sequence[str] = ()

    def value(self) -> ColumnElement:
        if self.kind == "text":
            return SortableText(sa.func.lower(sa.func.nullif(self.expr, "")))
        if self.kind == "ordered":
            return sa.case({v: i for i, v in enumerate(self.order)}, value=self.expr, else_=None)
        return self.expr


def search_filter(column: ColumnElement, q: str | None) -> ColumnElement | None:
    """``column LIKE %q%``, with q folded and its wildcards escaped; None for an empty search."""
    folded = fold((q or "").strip())
    if not folded:
        return None
    return column.like(contains_pattern(folded), escape=LIKE_ESCAPE)


def order_by(key: SortKey, direction: Direction, id_column: ColumnElement) -> list:
    value = key.value()
    ordered = value.desc() if direction == "desc" else value.asc()
    # (value IS NULL) puts the empty values last, whichever way the rest goes.
    return [value.is_(None).asc(), ordered, id_column.asc()]


@dataclass
class PageResult:
    rows: list[Row]
    total: int
    page: int
    page_size: int


def clamp_page(page: int, total: int, page_size: int = PAGE_SIZE) -> int:
    last = max(1, math.ceil(total / page_size))
    return min(max(page, 1), last)


def fetch_page(
    conn: Connection,
    query: sa.Select,
    *,
    sort: SortKey,
    direction: Direction,
    id_column: ColumnElement,
    page: int,
    page_size: int = PAGE_SIZE,
) -> PageResult:
    """One page of ``query``, which already has its joins and filters."""
    total = conn.execute(sa.select(sa.func.count()).select_from(query.order_by(None).subquery())).scalar_one()
    page = clamp_page(page, total, page_size)
    rows = conn.execute(
        query.order_by(*order_by(sort, direction, id_column)).limit(page_size).offset((page - 1) * page_size)
    ).all()
    return PageResult(rows=list(rows), total=total, page=page, page_size=page_size)
