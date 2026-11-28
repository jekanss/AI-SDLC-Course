from datetime import date, datetime
from typing import Literal

from backend.core.schemas import Email, Model, Name, Option, OptionalText50, OptionalText200, Page, Ref, Request
from backend.crm.stages import Stage

Status = Literal["lead", "qualified", "customer"]
ContactSort = Literal["name", "job_title", "organization", "email", "phone", "status"]


class ContactIn(Request):
    name: Name
    email: Email = None
    phone: OptionalText50 = None
    job_title: OptionalText200 = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(Request):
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
    today: date


class ContactOption(Option):
    organization: Ref | None
