from datetime import date, datetime
from typing import Literal

from backend.core.schemas import Model, Name, OptionalText100, OptionalText5000, Page, WebAddress
from backend.crm.contacts.schemas import Author, ContactSummary, DealSummary, RecordRequest

OrganizationSort = Literal["name", "industry", "website", "contacts", "deals"]


class OrganizationIn(RecordRequest):
    name: Name
    website: WebAddress = None
    industry: OptionalText100 = None
    notes: OptionalText5000 = None


class OrganizationPatch(RecordRequest):
    name: Name | None = None
    website: WebAddress = None
    industry: OptionalText100 = None
    notes: OptionalText5000 = None


class OrganizationListItem(Model):
    id: int
    name: str
    industry: str | None
    website: str | None
    contacts: int
    deals: int


class OrganizationPage(Page):
    items: list[OrganizationListItem]


class OrganizationCounts(Model):
    contacts: int
    deals: int


class OrganizationDetail(Model):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contacts: list[ContactSummary]
    deals: list[DealSummary]
    counts: OrganizationCounts
    created_at: datetime
    updated_at: datetime
    created_by: Author
    updated_by: Author
    today: date
