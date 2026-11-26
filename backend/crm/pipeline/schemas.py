from datetime import date
from typing import Annotated

from pydantic import Field

from backend.core.schemas import Model, Ref, Request
from backend.crm.deals.schemas import Notice, Stage


class Card(Model):
    id: int
    name: str
    value: int
    probability: int
    close_date: date
    late: bool
    organization: Ref | None
    contact: Ref | None


class Column(Model):
    stage: Stage
    count: int
    total_value: int
    expected_revenue: int
    cards: list[Card]


class BoardTotals(Model):
    """The open deals only: Won and Lost don't count towards them."""

    open_value: int
    expected_revenue: int
    open_deals: int


class Board(Model):
    today: date
    columns: list[Column]
    totals: BoardTotals


class MoveIn(Request):
    stage: Stage
    # The place in the destination column, where 0 is the top. It's clamped to the column's length.
    index: Annotated[int, Field(ge=0)]


class Moved(Model):
    board: Board
    notice: Notice
