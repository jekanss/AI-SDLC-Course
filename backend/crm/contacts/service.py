import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.core import clock, errors
from backend.core.listing import Direction, SortKey, fetch_page, search_filter
from backend.core.schemas import ref
from backend.core.users import Person
from backend.crm import links, search
from backend.crm.stages import STATUSES
from backend.crm.tables import activities, contacts, deals, organizations

from .schemas import (
    ContactCounts,
    ContactDetail,
    ContactIn,
    ContactListItem,
    ContactOption,
    ContactPage,
    ContactPatch,
    ContactSort,
    Status,
    StatusCounts,
)

_org = organizations.alias("org")

SORTS: dict[str, SortKey] = {
    "name": SortKey(contacts.c.name, "text"),
    "job_title": SortKey(contacts.c.job_title, "text"),
    "organization": SortKey(_org.c.name, "text"),
    "email": SortKey(contacts.c.email, "text"),
    "phone": SortKey(contacts.c.phone, "text"),
    "status": SortKey(contacts.c.status, "ordered", STATUSES),
}

_FROM = contacts.outerjoin(_org, contacts.c.organization_id == _org.c.id)


def list_page(
    conn: Connection,
    q: str | None,
    status: Status | None,
    sort: ContactSort | None,
    direction: Direction,
    page: int,
) -> ContactPage:
    found = search_filter(contacts.c.search_text, q)
    searched = [found] if found is not None else []

    # The counts follow the search box, but not the status filter.
    counted = dict(
        conn.execute(sa.select(contacts.c.status, sa.func.count()).where(*searched).group_by(contacts.c.status)).all()
    )
    status_counts = StatusCounts(
        all=sum(counted.values()),
        lead=counted.get("lead", 0),
        qualified=counted.get("qualified", 0),
        customer=counted.get("customer", 0),
    )

    query = (
        sa.select(
            contacts.c.id,
            contacts.c.name,
            contacts.c.job_title,
            contacts.c.email,
            contacts.c.phone,
            contacts.c.status,
            contacts.c.organization_id,
            _org.c.name.label("organization_name"),
        )
        .select_from(_FROM)
        .where(*searched)
    )
    if status:
        query = query.where(contacts.c.status == status)
    result = fetch_page(
        conn,
        query,
        sort=SORTS[sort or "name"],
        direction=direction,
        id_column=contacts.c.id,
        page=page,
    )
    return ContactPage(
        items=[
            ContactListItem(
                id=r.id,
                name=r.name,
                job_title=r.job_title,
                organization=ref(r.organization_id, r.organization_name),
                email=r.email,
                phone=r.phone,
                status=r.status,
            )
            for r in result.rows
        ],
        total=result.total,
        page=result.page,
        page_size=result.page_size,
        status_counts=status_counts,
    )


def options(conn: Connection, q: str | None) -> list[ContactOption]:
    query = (
        sa.select(contacts.c.id, contacts.c.name, contacts.c.organization_id, _org.c.name.label("org"))
        .select_from(_FROM)
        .order_by(sa.func.lower(contacts.c.name), contacts.c.id)
    )
    rows = links.pick_options(conn, query, contacts, q)
    return [ContactOption(id=r.id, name=r.name, organization=ref(r.organization_id, r.org)) for r in rows]


def detail(conn: Connection, contact_id: int) -> ContactDetail:
    row = conn.execute(
        sa.select(contacts, _org.c.name.label("organization_name"), *links.author_names(contacts))
        .select_from(_FROM)
        .where(contacts.c.id == contact_id)
    ).first()
    if row is None:
        raise errors.not_found()
    sales = links.deal_summaries(conn, deals.c.contact_id == contact_id)
    return ContactDetail(
        id=row.id,
        name=row.name,
        email=row.email,
        phone=row.phone,
        job_title=row.job_title,
        status=row.status,
        organization=ref(row.organization_id, row.organization_name),
        deals=sales,
        counts=ContactCounts(
            activities=links.count(conn, activities, activities.c.contact_id == contact_id),
            deals=len(sales),
        ),
        created_at=row.created_at,
        updated_at=row.updated_at,
        created_by=links.author(row, "created_by"),
        updated_by=links.author(row, "updated_by"),
        today=clock.today(),
    )


def create(conn: Connection, data: ContactIn, person: Person) -> ContactDetail:
    links.check_links(conn, {"organization_id": (organizations, data.organization_id)})
    moment = clock.now()
    contact_id = conn.execute(
        contacts.insert()
        .values(
            **data.model_dump(),
            search_text="",
            name_search="",
            created_at=moment,
            updated_at=moment,
            created_by=person.id,
            updated_by=person.id,
        )
        .returning(contacts.c.id)
    ).scalar_one()
    search.refresh(conn, contact_ids=[contact_id])
    return detail(conn, contact_id)


def update(conn: Connection, contact_id: int, data: ContactPatch, person: Person) -> ContactDetail:
    if not links.exists(conn, contacts, contact_id):
        raise errors.not_found()
    sent = data.model_dump(exclude_unset=True)
    links.reject_nulls(sent, ("name", "status"))
    links.check_links(conn, {"organization_id": (organizations, sent.get("organization_id"))})
    conn.execute(
        sa.update(contacts)
        .where(contacts.c.id == contact_id)
        .values(**sent, updated_at=clock.now(), updated_by=person.id)
    )
    # The deals where it's the main contact hold its name in their search text.
    search.refresh(conn, contact_ids=[contact_id], deal_ids=search.deals_of_contact(conn, contact_id))
    return detail(conn, contact_id)


def delete(conn: Connection, contact_id: int) -> None:
    """Its activities are deleted. Its deals stay, with no main contact."""
    if not links.exists(conn, contacts, contact_id):
        raise errors.not_found()
    deal_ids = search.deals_of_contact(conn, contact_id)
    conn.execute(sa.delete(contacts).where(contacts.c.id == contact_id))
    search.refresh(conn, deal_ids=deal_ids)
