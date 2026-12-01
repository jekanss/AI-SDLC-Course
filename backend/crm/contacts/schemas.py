from datetime import date, datetime
from typing import Any, Literal

from pydantic import model_validator

from backend.core.schemas import Email, Model, Name, Option, OptionalText50, OptionalText200, Page, Ref, Request
from backend.crm.stages import Stage

Status = Literal["lead", "qualified", "customer"]
ContactSort = Literal["name", "job_title", "organization", "email", "phone", "status"]

# Set by the server from the signed-in person, never taken from a request.
SET_BY_SERVER = ("created_by", "updated_by")


class Author(Model):
    """Who added or last changed a record: their ``users`` row's id and name."""

    id: str
    name: str


class RecordRequest(Request):
    """A record's create or update body, shared by the CRM's parts.

    ``created_by`` and ``updated_by`` come from the session, so a body that
    names them has them ignored, rather than refused like any other unknown field.
    """

    @model_validator(mode="before")
    @classmethod
    def _ignore_authors(cls, data: Any) -> Any:
        if isinstance(data, dict):
            return {key: value for key, value in data.items() if key not in SET_BY_SERVER}
        return data


class ContactIn(RecordRequest):
    name: Name
    email: Email = None
    phone: OptionalText50 = None
    job_title: OptionalText200 = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(RecordRequest):
    name: Name | None = None
    email: Email = None
    phone: OptionalText50 = None
    job_title: OptionalText200 = None
    organization_id: int | None = None
    status: Status | None = None


class ContactSummary(Model):
    id: int
    name: str
    job_title: str | None
    status: Status


class ContactListItem(Model):
    id: int
    name: str
    job_title: str | None
    organization: Ref | None
    email: str | None
    phone: str | None
    status: Status


class StatusCounts(Model):
    all: int
    lead: int
    qualified: int
    customer: int


class ContactPage(Page):
    items: list[ContactListItem]
    status_counts: StatusCounts


class DealSummary(Model):
    id: int
    name: str
    stage: Stage
    value: int
    close_date: date
    late: bool


class ContactCounts(Model):
    activities: int
    deals: int


class ContactDetail(Model):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: Status
    organization: Ref | None
    deals: list[DealSummary]
    counts: ContactCounts
    created_at: datetime
    updated_at: datetime
    created_by: Author
    updated_by: Author
    today: date


class ContactOption(Option):
    organization: Ref | None
