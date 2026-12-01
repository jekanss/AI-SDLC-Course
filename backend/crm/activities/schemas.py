from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from backend.core.schemas import Model, Ref
from backend.crm.contacts.schemas import Author, RecordRequest
from backend.crm.stages import Stage

ActivityType = Literal["note", "call", "email"]
Description = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]


class ActivityIn(RecordRequest):
    type: ActivityType = "note"
    contact_id: int | None = None
    deal_id: int | None = None
    description: Description
    # Left out, it's today.
    occurred_on: date | None = None
    follow_up_date: date | None = None
    done: bool = False


class ActivityPatch(RecordRequest):
    type: ActivityType | None = None
    description: Description | None = None
    occurred_on: date | None = None
    follow_up_date: date | None = None
    done: bool | None = None


class Activity(Model):
    id: int
    type: ActivityType
    contact: Ref | None
    deal: Ref | None
    description: str
    occurred_on: date
    follow_up_date: date | None
    done: bool
    created_at: datetime
    updated_at: datetime
    created_by: Author
    updated_by: Author


class ActivityEntry(Model):
    """An activity on a timeline. ``deal`` is set when it was logged on a deal."""

    kind: Literal["activity"] = "activity"
    id: int
    type: ActivityType
    description: str
    date: date
    occurred_on: date
    follow_up_date: date | None
    done: bool
    created_at: datetime
    created_by: Author
    contact: Ref | None
    deal: Ref | None


class StageChangeEntry(Model):
    """A deal's move from one stage to another, shown in the current language."""

    kind: Literal["stage_change"] = "stage_change"
    id: int
    date: date
    changed_at: datetime
    from_stage: Stage
    to_stage: Stage
    deal: Ref


TimelineEntry = Annotated[ActivityEntry | StageChangeEntry, Field(discriminator="kind")]


class Timeline(Model):
    today: date
    entries: list[TimelineEntry]
