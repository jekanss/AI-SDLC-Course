from datetime import date
from typing import Literal

from backend.core.schemas import Model, Ref
from backend.crm.activities.schemas import ActivityType, TimelineEntry
from backend.crm.deals.schemas import Stage


class Summary(Model):
    """The figures in the line under the title."""

    open_deals: int
    open_value: int
    overdue: int


class StageTotal(Model):
    stage: Stage
    deals: int
    value: int
    expected_revenue: int


class OpenPipeline(Model):
    value: int
    expected_revenue: int
    deals: int
    by_stage: list[StageTotal]


class MonthWon(Model):
    revenue: int
    deals: int


class Month(Model):
    """One month: ``month`` is its first day."""

    month: date
    revenue: int
    won: int
    lost: int


class Year(Model):
    """The last 12 months, the current one included."""

    revenue: int
    won: int
    lost: int
    # won ÷ (won + lost), or None when nothing has closed.
    win_rate: float | None


class FunnelBand(Model):
    stage: Stage
    value: int
    deals: int


class FollowUpRecord(Model):
    kind: Literal["contact", "deal"]
    id: int
    name: str
    organization: Ref | None


class FollowUp(Model):
    id: int
    type: ActivityType
    description: str
    follow_up_date: date
    record: FollowUpRecord


class FollowUps(Model):
    overdue: list[FollowUp]
    upcoming: list[FollowUp]


class Dashboard(Model):
    today: date
    summary: Summary
    open: OpenPipeline
    this_month: MonthWon
    last_month: MonthWon
    year: Year
    months: list[Month]
    funnel: list[FunnelBand]
    follow_ups: FollowUps
    recent: list[TimelineEntry]
