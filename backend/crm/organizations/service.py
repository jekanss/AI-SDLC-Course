import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.core import clock, errors
from backend.core.listing import Direction, SortKey, fetch_page, search_filter
from backend.core.schemas import Option
from backend.core.users import Person
from backend.crm import links, search
from backend.crm.contacts.schemas import ContactSummary
from backend.crm.tables import contacts, deals, organizations

from .schemas import (
    OrganizationCounts,
    OrganizationDetail,
    OrganizationIn,
    OrganizationListItem,
    OrganizationPage,
    OrganizationPatch,
    OrganizationSort,
)

_contacts_count = (
    sa.select(sa.func.count())
    .where(contacts.c.organization_id == organizations.c.id)
    .correlate(organizations)
    .scalar_subquery()
)
_deals_count = (
    sa.select(sa.func.count())
    .where(deals.c.organization_id == organizations.c.id)
    .correlate(organizations)
    .scalar_subquery()
)

SORTS: dict[str, SortKey] = {
    "name": SortKey(organizations.c.name, "text"),
    "industry": SortKey(organizations.c.industry, "text"),
    "website": SortKey(organizations.c.website, "text"),
    "contacts": SortKey(_contacts_count),
    "deals": SortKey(_deals_count),
}


def list_page(
    conn: Connection,
    q: str | None,
    sort: OrganizationSort | None,
    direction: Direction,
    page: int,
) -> OrganizationPage:
    query = sa.select(
        organizations.c.id,
        organizations.c.name,
        organizations.c.industry,
        organizations.c.website,
        _contacts_count.label("contacts"),
        _deals_count.label("deals"),
    )
    found = search_filter(organizations.c.search_text, q)
    if found is not None:
        query = query.where(found)
    result = fetch_page(
        conn,
        query,
        sort=SORTS[sort or "name"],
        direction=direction,
        id_column=organizations.c.id,
        page=page,
    )
    return OrganizationPage(
        items=[OrganizationListItem.model_validate(r._mapping) for r in result.rows],
        total=result.total,
        page=result.page,
        page_size=result.page_size,
    )


def options(conn: Connection, q: str | None) -> list[Option]:
    query = sa.select(organizations.c.id, organizations.c.name).order_by(
        sa.func.lower(organizations.c.name), organizations.c.id
    )
    rows = links.pick_options(conn, query, organizations, q)
    return [Option(id=r.id, name=r.name) for r in rows]


def industries(conn: Connection) -> list[str]:
    rows = conn.execute(
        sa.select(organizations.c.industry)
        .where(organizations.c.industry.is_not(None), organizations.c.industry != "")
        .group_by(organizations.c.industry)
        .order_by(sa.func.lower(organizations.c.industry))
    ).scalars()
    seen: set[str] = set()
    result = []
    for name in rows:
        if name.casefold() not in seen:
            seen.add(name.casefold())
            result.append(name)
    return result


def detail(conn: Connection, org_id: int) -> OrganizationDetail:
    row = conn.execute(
        sa.select(organizations, *links.author_names(organizations)).where(organizations.c.id == org_id)
    ).first()
    if row is None:
        raise errors.not_found()
    people = conn.execute(
        sa.select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.status)
        .where(contacts.c.organization_id == org_id)
        .order_by(sa.func.lower(contacts.c.name), contacts.c.id)
    ).all()
    sales = links.deal_summaries(conn, deals.c.organization_id == org_id)
    return OrganizationDetail(
        id=row.id,
        name=row.name,
        website=row.website,
        industry=row.industry,
        notes=row.notes,
        contacts=[ContactSummary.model_validate(p._mapping) for p in people],
        deals=sales,
        counts=OrganizationCounts(contacts=len(people), deals=len(sales)),
        created_at=row.created_at,
        updated_at=row.updated_at,
        created_by=links.author(row, "created_by"),
        updated_by=links.author(row, "updated_by"),
        today=clock.today(),
    )


def create(conn: Connection, data: OrganizationIn, person: Person) -> OrganizationDetail:
    moment = clock.now()
    org_id = conn.execute(
        organizations.insert()
        .values(
            **data.model_dump(),
            search_text="",
            name_search="",
            created_at=moment,
            updated_at=moment,
            created_by=person.id,
            updated_by=person.id,
        )
        .returning(organizations.c.id)
    ).scalar_one()
    search.refresh(conn, organization_ids=[org_id])
    return detail(conn, org_id)


def update(conn: Connection, org_id: int, data: OrganizationPatch, person: Person) -> OrganizationDetail:
    if not links.exists(conn, organizations, org_id):
        raise errors.not_found()
    sent = data.model_dump(exclude_unset=True)
    links.reject_nulls(sent, ("name",))
    conn.execute(
        sa.update(organizations)
        .where(organizations.c.id == org_id)
        .values(**sent, updated_at=clock.now(), updated_by=person.id)
    )
    # Its contacts' and deals' search text holds its name.
    search.refresh(
        conn,
        organization_ids=[org_id],
        contact_ids=search.contacts_of_organization(conn, org_id),
        deal_ids=search.deals_of_organization(conn, org_id),
    )
    return detail(conn, org_id)


def delete(conn: Connection, org_id: int) -> None:
    """Its contacts and deals stay, with no organization."""
    if not links.exists(conn, organizations, org_id):
        raise errors.not_found()
    contact_ids = search.contacts_of_organization(conn, org_id)
    deal_ids = search.deals_of_organization(conn, org_id)
    conn.execute(sa.delete(organizations).where(organizations.c.id == org_id))
    search.refresh(conn, contact_ids=contact_ids, deal_ids=deal_ids)
