from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field

from backend.core.schemas import Model, Name, Page, Ref
from backend.crm.contacts.schemas import Author, RecordRequest
from backend.crm.stages import Stage

__all__ = ["Stage"]
DealSort = Literal["name", "organization", "contact", "stage", "value", "probability", "close_date"]

Value = Annotated[int, Field(ge=0, le=1_000_000_000)]
Probability = Annotated[int, Field(ge=0, le=100)]


class DealIn(RecordRequest):
    name: Name
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "new"
    value: Value
    # Left out, it's the stage's usual probability.
    probability: Probability | None = None
    close_date: date


class DealPatch(RecordRequest):
    name: Name | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value: Value | None = None
    probability: Probability | None = None
    close_date: date | None = None


class DealListItem(Model):
    id: int
    name: str
    organization: Ref | None
    contact: Ref | None
    stage: Stage
    value: int
    probability: int
    close_date: date
    late: bool


class DealPage(Page):
    items: list[DealListItem]


class DealCounts(Model):
    activities: int


class DealDetail(Model):
    id: int
    name: str
    organization: Ref | None
    contact: Ref | None
    stage: Stage
    value: int
    probability: int
    expected_revenue: int
    close_date: date
    late: bool
    position: int
    counts: DealCounts
    created_at: datetime
    updated_at: datetime
    created_by: Author
    updated_by: Author
    today: date


class Notice(Model):
    """What changed by itself when a deal was saved or moved.

    ``became_customer`` is the main contact who has just become a customer.
    ``offer_close_today`` is true after a move to Won or Lost when the close
    date isn't today, so the app can offer **Set close date to today**.
    """

    became_customer: Ref | None
    offer_close_today: bool
    today: date


class DealSaved(Model):
    deal: DealDetail
    notice: Notice
