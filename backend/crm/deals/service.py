import sqlalchemy as sa
from sqlalchemy.engine import Connection, Row

from backend.core import clock, errors
from backend.core.listing import Direction, SortKey, fetch_page, search_filter
from backend.core.schemas import Option, Ref, ref
from backend.core.users import Person
from backend.crm import links, rules, search
from backend.crm.stages import CLOSED_STAGES, STAGES
from backend.crm.tables import activities, contacts, deals, organizations, stage_changes

from .schemas import (
    DealCounts,
    DealDetail,
    DealIn,
    DealListItem,
    DealPage,
    DealPatch,
    DealSaved,
    DealSort,
    Notice,
)

_org = organizations.alias("org")
_person = contacts.alias("person")
_FROM = deals.outerjoin(_org, deals.c.organization_id == _org.c.id).outerjoin(
    _person, deals.c.contact_id == _person.c.id
)
_COLUMNS = (
    deals,
    _org.c.name.label("organization_name"),
    _person.c.name.label("contact_name"),
)

SORTS: dict[str, SortKey] = {
    "name": SortKey(deals.c.name, "text"),
    "organization": SortKey(_org.c.name, "text"),
    "contact": SortKey(_person.c.name, "text"),
    "stage": SortKey(deals.c.stage, "ordered", STAGES),
    "value": SortKey(deals.c.value),
    "probability": SortKey(deals.c.probability),
    "close_date": SortKey(deals.c.close_date),
}


# ---------------------------------------------------------------- positions


def column_ids(conn: Connection, stage: str) -> list[int]:
    """The ids in a column, top first."""
    return list(
        conn.scalars(sa.select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id))
    )


def write_positions(conn: Connection, ids: list[int], person: Person) -> None:
    """Numbers the cards in ``ids`` from 0. A card whose place changes gets ``person`` as ``updated_by``."""
    if not ids:
        return
    conn.execute(
        sa.update(deals)
        .where(deals.c.id == sa.bindparam("row_id"), deals.c.position != sa.bindparam("new_position"))
        .values(position=sa.bindparam("new_position"), updated_by=person.id),
        [{"row_id": deal_id, "new_position": pos} for pos, deal_id in enumerate(ids)],
    )


def place(conn: Connection, deal_id: int, from_stage: str | None, to_stage: str, index: int, person: Person) -> None:
    """Puts the card at ``index`` in ``to_stage`` and renumbers the columns it left and joined."""
    columns = {to_stage: column_ids(conn, to_stage)}
    if from_stage and from_stage != to_stage:
        columns[from_stage] = column_ids(conn, from_stage)
    for ids in rules.reorder(columns, deal_id, to_stage, index).values():
        write_positions(conn, ids, person)


# ---------------------------------------------------------------- stage rules


def change_stage(
    conn: Connection,
    deal: Row,
    new_stage: str,
    probability_sent: int | None,
    index: int,
    person: Person,
    *,
    created: bool = False,
) -> Ref | None:
    """Changes a deal's stage, in the caller's transaction. Used by the form and the pipeline.

    1. It saves the new stage. The probability becomes the stage's usual one,
       unless a different figure was sent in the same save.
    2. It adds a stage-change row (not for a deal that's just been created).
    3. In Won, the main contact becomes a customer, changed by ``person``.
    4. It puts the card at ``index`` in the new column.

    Returns the contact who has just become a customer, if any.
    """
    if created:
        probability = probability_sent if probability_sent is not None else rules.usual_probability(new_stage)
    else:
        probability = rules.probability_after_change(new_stage, deal.probability, probability_sent)
    conn.execute(
        sa.update(deals)
        .where(deals.c.id == deal.id)
        .values(stage=new_stage, probability=probability, updated_by=person.id)
    )

    if not created:
        conn.execute(
            stage_changes.insert().values(
                deal_id=deal.id, from_stage=deal.stage, to_stage=new_stage, changed_at=clock.now()
            )
        )

    became = None
    if new_stage == "won" and deal.contact_id is not None:
        customer = conn.execute(
            sa.select(contacts.c.id, contacts.c.name, contacts.c.status).where(contacts.c.id == deal.contact_id)
        ).one()
        if customer.status != "customer":
            conn.execute(
                sa.update(contacts)
                .where(contacts.c.id == customer.id)
                .values(status="customer", updated_at=clock.now(), updated_by=person.id)
            )
            became = Ref(id=customer.id, name=customer.name)

    place(conn, deal.id, None if created else deal.stage, new_stage, index, person)
    return became


def notice(became: Ref | None, moved_to: str | None, close_date) -> Notice:
    today = clock.today()
    return Notice(
        became_customer=became,
        offer_close_today=moved_to in CLOSED_STAGES and close_date != today,
        today=today,
    )


# ---------------------------------------------------------------- reads


def _row(conn: Connection, deal_id: int) -> Row:
    row = conn.execute(sa.select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise errors.not_found()
    return row


def list_page(
    conn: Connection,
    q: str | None,
    sort: DealSort | None,
    direction: Direction,
    page: int,
) -> DealPage:
    query = sa.select(*_COLUMNS).select_from(_FROM)
    found = search_filter(deals.c.search_text, q)
    if found is not None:
        query = query.where(found)
    result = fetch_page(
        conn,
        query,
        sort=SORTS[sort or "close_date"],
        direction=direction,
        id_column=deals.c.id,
        page=page,
    )
    today = clock.today()
    return DealPage(
        items=[
            DealListItem(
                id=r.id,
                name=r.name,
                organization=ref(r.organization_id, r.organization_name),
                contact=ref(r.contact_id, r.contact_name),
                stage=r.stage,
                value=r.value,
                probability=r.probability,
                close_date=r.close_date,
                late=rules.is_late(r.stage, r.close_date, today),
            )
            for r in result.rows
        ],
        total=result.total,
        page=result.page,
        page_size=result.page_size,
    )


def options(conn: Connection, q: str | None) -> list[Option]:
    query = sa.select(deals.c.id, deals.c.name).order_by(sa.func.lower(deals.c.name), deals.c.id)
    rows = links.pick_options(conn, query, deals, q)
    return [Option(id=r.id, name=r.name) for r in rows]


def detail(conn: Connection, deal_id: int) -> DealDetail:
    r = conn.execute(
        sa.select(*_COLUMNS, *links.author_names(deals)).select_from(_FROM).where(deals.c.id == deal_id)
    ).first()
    if r is None:
        raise errors.not_found()
    today = clock.today()
    return DealDetail(
        id=r.id,
        name=r.name,
        organization=ref(r.organization_id, r.organization_name),
        contact=ref(r.contact_id, r.contact_name),
        stage=r.stage,
        value=r.value,
        probability=r.probability,
        expected_revenue=rules.expected_revenue([(r.value, r.probability)]),
        close_date=r.close_date,
        late=rules.is_late(r.stage, r.close_date, today),
        position=r.position,
        counts=DealCounts(activities=links.count(conn, activities, activities.c.deal_id == deal_id)),
        created_at=r.created_at,
        updated_at=r.updated_at,
        created_by=links.author(r, "created_by"),
        updated_by=links.author(r, "updated_by"),
        today=today,
    )


# ---------------------------------------------------------------- writes


def _check_links(conn: Connection, sent: dict) -> None:
    links.check_links(
        conn,
        {
            "organization_id": (organizations, sent.get("organization_id")),
            "contact_id": (contacts, sent.get("contact_id")),
        },
    )


def create(conn: Connection, data: DealIn, person: Person) -> DealSaved:
    values = data.model_dump()
    _check_links(conn, values)
    stage = values.pop("stage")
    probability_sent = values.pop("probability")
    moment = clock.now()
    deal_id = conn.execute(
        deals.insert()
        .values(
            **values,
            stage=stage,
            probability=rules.usual_probability(stage),
            position=-1,
            search_text="",
            name_search="",
            created_at=moment,
            updated_at=moment,
            created_by=person.id,
            updated_by=person.id,
        )
        .returning(deals.c.id)
    ).scalar_one()
    # A new deal goes to the top of its column.
    became = change_stage(conn, _row(conn, deal_id), stage, probability_sent, 0, person, created=True)
    search.refresh(conn, deal_ids=[deal_id])
    return DealSaved(deal=detail(conn, deal_id), notice=notice(became, None, values["close_date"]))


def update(conn: Connection, deal_id: int, data: DealPatch, person: Person) -> DealSaved:
    current = _row(conn, deal_id)
    sent = data.model_dump(exclude_unset=True)
    links.reject_nulls(sent, ("name", "stage", "value", "probability", "close_date"))
    _check_links(conn, sent)

    new_stage = sent.pop("stage", current.stage)
    probability_sent = sent.pop("probability", None)
    conn.execute(
        sa.update(deals).where(deals.c.id == deal_id).values(**sent, updated_at=clock.now(), updated_by=person.id)
    )

    became = None
    moved_to = None
    if new_stage != current.stage:
        # A stage changed in the form puts the card at the top of its new column.
        became = change_stage(conn, _row(conn, deal_id), new_stage, probability_sent, 0, person)
        moved_to = new_stage
    elif probability_sent is not None:
        conn.execute(sa.update(deals).where(deals.c.id == deal_id).values(probability=probability_sent))

    search.refresh(conn, deal_ids=[deal_id])
    saved = detail(conn, deal_id)
    return DealSaved(deal=saved, notice=notice(became, moved_to, saved.close_date))


def move(conn: Connection, deal_id: int, stage: str, index: int, person: Person) -> Notice:
    """A move on the pipeline. Within a column it only reorders.

    The cards whose place changes, the moved one among them, get ``person`` as ``updated_by``.
    """
    current = _row(conn, deal_id)
    if stage == current.stage:
        place(conn, deal_id, stage, stage, index, person)
        return notice(None, None, current.close_date)
    became = change_stage(conn, current, stage, None, index, person)
    conn.execute(sa.update(deals).where(deals.c.id == deal_id).values(updated_at=clock.now()))
    return notice(became, stage, current.close_date)


def delete(conn: Connection, deal_id: int, person: Person) -> None:
    """Its activities and stage changes are deleted, and its column is renumbered."""
    current = _row(conn, deal_id)
    conn.execute(sa.delete(deals).where(deals.c.id == deal_id))
    write_positions(conn, column_ids(conn, current.stage), person)
