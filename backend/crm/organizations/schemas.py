from datetime import date, datetime
from typing import Literal

from backend.core.schemas import Model, Name, Page, Request, optional_text, web_address
from backend.crm.contacts.schemas import DealSummary, ContactSummary

OrganizationSort = Literal["name", "industry", "website", "contacts", "deals"]


class OrganizationIn(Request):
    name: Name
    website: web_address(500) = None
    industry: optional_text(100) = None
    notes: optional_text(5000) = None


class OrganizationPatch(Request):
    name: Name | None = None
    website: web_address(500) = None
    industry: optional_text(100) = None
    notes: optional_text(5000) = None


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
    today: date
