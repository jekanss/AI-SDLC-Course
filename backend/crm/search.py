"""Keeps each record's hidden ``search_text`` and ``name_search`` up to date (decision 12).

``name_search`` is the record's name folded like ``search_text``, for the top
bar's search.

A contact's search text holds its organization's name, and a deal's holds its
organization's and main contact's names. Renaming or deleting one of those
refreshes the records that mention it, in the same transaction.
"""

from collections.abc import Iterable

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.core.text import fold, search_text

from .tables import contacts, deals, organizations


def _ids(values: Iterable[int] | None) -> list[int]:
    return sorted(set(values or ()))


def refresh(
    conn: Connection,
    organization_ids: Iterable[int] | None = None,
    contact_ids: Iterable[int] | None = None,
    deal_ids: Iterable[int] | None = None,
) -> None:
    """Recomputes ``search_text`` and ``name_search`` for the given records, from their joined records."""
    org_ids = _ids(organization_ids)
    if org_ids:
        rows = conn.execute(
            sa.select(
                organizations.c.id,
                organizations.c.name,
                organizations.c.website,
                organizations.c.industry,
            ).where(organizations.c.id.in_(org_ids))
        ).all()
        _update(conn, organizations, {r.id: (search_text(r.name, r.website, r.industry), r.name) for r in rows})

    person_ids = _ids(contact_ids)
    if person_ids:
        org = organizations.alias("org")
        rows = conn.execute(
            sa.select(
                contacts.c.id,
                contacts.c.name,
                contacts.c.email,
                contacts.c.phone,
                contacts.c.job_title,
                org.c.name.label("organization"),
            )
            .select_from(contacts.outerjoin(org, contacts.c.organization_id == org.c.id))
            .where(contacts.c.id.in_(person_ids))
        ).all()
        _update(
            conn,
            contacts,
            {r.id: (search_text(r.name, r.email, r.phone, r.job_title, r.organization), r.name) for r in rows},
        )

    sale_ids = _ids(deal_ids)
    if sale_ids:
        org = organizations.alias("org")
        person = contacts.alias("person")
        rows = conn.execute(
            sa.select(
                deals.c.id,
                deals.c.name,
                org.c.name.label("organization"),
                person.c.name.label("contact"),
            )
            .select_from(
                deals.outerjoin(org, deals.c.organization_id == org.c.id).outerjoin(
                    person, deals.c.contact_id == person.c.id
                )
            )
            .where(deals.c.id.in_(sale_ids))
        ).all()
        _update(conn, deals, {r.id: (search_text(r.name, r.organization, r.contact), r.name) for r in rows})


def _update(conn: Connection, table: sa.Table, texts: dict[int, tuple[str, str]]) -> None:
    """``texts`` maps each id to its search text and its name."""
    if not texts:
        return
    stmt = (
        sa.update(table)
        .where(table.c.id == sa.bindparam("row_id"))
        .values(search_text=sa.bindparam("text"), name_search=sa.bindparam("folded_name"))
    )
    conn.execute(stmt, [{"row_id": i, "text": t, "folded_name": fold(name)} for i, (t, name) in texts.items()])


def contacts_of_organization(conn: Connection, org_id: int) -> list[int]:
    return list(conn.scalars(sa.select(contacts.c.id).where(contacts.c.organization_id == org_id)))


def deals_of_organization(conn: Connection, org_id: int) -> list[int]:
    return list(conn.scalars(sa.select(deals.c.id).where(deals.c.organization_id == org_id)))


def deals_of_contact(conn: Connection, contact_id: int) -> list[int]:
    return list(conn.scalars(sa.select(deals.c.id).where(deals.c.contact_id == contact_id)))
