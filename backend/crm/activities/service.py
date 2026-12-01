import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.core import clock, errors
from backend.core.schemas import ref
from backend.core.users import Person
from backend.crm import links
from backend.crm.tables import activities, contacts, deals

from .schemas import Activity, ActivityIn, ActivityPatch

_person = contacts.alias("person")
_sale = deals.alias("sale")


def detail(conn: Connection, activity_id: int) -> Activity:
    r = conn.execute(
        sa.select(
            activities,
            _person.c.name.label("contact_name"),
            _sale.c.name.label("deal_name"),
            *links.author_names(activities),
        )
        .select_from(
            activities.outerjoin(_person, activities.c.contact_id == _person.c.id).outerjoin(
                _sale, activities.c.deal_id == _sale.c.id
            )
        )
        .where(activities.c.id == activity_id)
    ).first()
    if r is None:
        raise errors.not_found()
    return Activity(
        id=r.id,
        type=r.type,
        contact=ref(r.contact_id, r.contact_name),
        deal=ref(r.deal_id, r.deal_name),
        description=r.description,
        occurred_on=r.occurred_on,
        follow_up_date=r.follow_up_date,
        done=r.done,
        created_at=r.created_at,
        updated_at=r.updated_at,
        created_by=links.author(r, "created_by"),
        updated_by=links.author(r, "updated_by"),
    )


def create(conn: Connection, data: ActivityIn, person: Person) -> Activity:
    # Exactly one of contact_id and deal_id.
    if data.contact_id is None and data.deal_id is None:
        raise errors.field_errors({"contact_id": errors.REQUIRED, "deal_id": errors.REQUIRED})
    if data.contact_id is not None and data.deal_id is not None:
        raise errors.field_errors({"contact_id": errors.INVALID, "deal_id": errors.INVALID})
    links.check_links(conn, {"contact_id": (contacts, data.contact_id), "deal_id": (deals, data.deal_id)})
    moment = clock.now()
    values = data.model_dump()
    values["occurred_on"] = values["occurred_on"] or clock.today()
    # Done only means something when there's a follow-up date.
    values["done"] = bool(values["done"] and values["follow_up_date"])
    activity_id = conn.execute(
        activities.insert()
        .values(**values, created_at=moment, updated_at=moment, created_by=person.id, updated_by=person.id)
        .returning(activities.c.id)
    ).scalar_one()
    return detail(conn, activity_id)


def update(conn: Connection, activity_id: int, data: ActivityPatch, person: Person) -> Activity:
    current = conn.execute(sa.select(activities.c.follow_up_date).where(activities.c.id == activity_id)).first()
    if current is None:
        raise errors.not_found()
    sent = data.model_dump(exclude_unset=True)
    links.reject_nulls(sent, ("type", "description", "occurred_on", "done"))
    # Done only means something when there's a follow-up date, as when it's created.
    # Clearing the follow-up date also clears done.
    if sent.get("follow_up_date", current.follow_up_date) is None:
        sent["done"] = False
    conn.execute(
        sa.update(activities)
        .where(activities.c.id == activity_id)
        .values(**sent, updated_at=clock.now(), updated_by=person.id)
    )
    return detail(conn, activity_id)


def delete(conn: Connection, activity_id: int) -> None:
    if not links.exists(conn, activities, activity_id):
        raise errors.not_found()
    conn.execute(sa.delete(activities).where(activities.c.id == activity_id))
