"""Timelines: activities and stage changes, newest first (decision 9).

Entries are sorted by day (an activity's ``occurred_on``, or the date of a stage
change's ``changed_at``), then by time (an activity's ``created_at``, or the
stage change's ``changed_at``).
"""

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.core import clock, errors
from backend.core.schemas import ref
from backend.crm import links
from backend.crm.tables import activities, contacts, deals, stage_changes

from .schemas import ActivityEntry, StageChangeEntry, Timeline, TimelineEntry

_person = contacts.alias("person")
_sale = deals.alias("sale")


def _activity_query():
    return sa.select(
        activities,
        _person.c.name.label("contact_name"),
        _sale.c.name.label("deal_name"),
        links.author_name(activities.c.created_by),
    ).select_from(
        activities.outerjoin(_person, activities.c.contact_id == _person.c.id).outerjoin(
            _sale, activities.c.deal_id == _sale.c.id
        )
    )


def _change_query():
    return sa.select(stage_changes, _sale.c.name.label("deal_name")).select_from(
        stage_changes.join(_sale, stage_changes.c.deal_id == _sale.c.id)
    )


def _activity_entry(r) -> ActivityEntry:
    return ActivityEntry(
        id=r.id,
        type=r.type,
        description=r.description,
        date=r.occurred_on,
        occurred_on=r.occurred_on,
        follow_up_date=r.follow_up_date,
        done=r.done,
        created_at=r.created_at,
        created_by=links.author(r, "created_by"),
        contact=ref(r.contact_id, r.contact_name),
        deal=ref(r.deal_id, r.deal_name),
    )


def _change_entry(r) -> StageChangeEntry:
    return StageChangeEntry(
        id=r.id,
        date=r.changed_at.date(),
        changed_at=r.changed_at,
        from_stage=r.from_stage,
        to_stage=r.to_stage,
        deal=ref(r.deal_id, r.deal_name),
    )


def _newest_first(entries: list[TimelineEntry]) -> list[TimelineEntry]:
    def key(e):
        moment = e.created_at if e.kind == "activity" else e.changed_at
        return (e.date, moment, e.kind == "stage_change", e.id)

    return sorted(entries, key=key, reverse=True)


def _build(conn: Connection, activity_where, change_where, limit: int | None = None) -> Timeline:
    activity_q = _activity_query().where(activity_where)
    change_q = _change_query().where(change_where)
    if limit is not None:
        activity_q = activity_q.order_by(
            activities.c.occurred_on.desc(), activities.c.created_at.desc(), activities.c.id.desc()
        ).limit(limit)
        change_q = change_q.order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc()).limit(limit)
    entries: list[TimelineEntry] = [_activity_entry(r) for r in conn.execute(activity_q)]
    entries += [_change_entry(r) for r in conn.execute(change_q)]
    entries = _newest_first(entries)
    if limit is not None:
        entries = entries[:limit]
    return Timeline(today=clock.today(), entries=entries)


def for_deal(conn: Connection, deal_id: int) -> Timeline:
    """A deal's activities and stage changes."""
    if not links.exists(conn, deals, deal_id):
        raise errors.not_found()
    return _build(conn, activities.c.deal_id == deal_id, stage_changes.c.deal_id == deal_id)


def for_contact(conn: Connection, contact_id: int) -> Timeline:
    """A contact's own activities, plus everything on the deals where it's the main contact."""
    if not links.exists(conn, contacts, contact_id):
        raise errors.not_found()
    their_deals = sa.select(deals.c.id).where(deals.c.contact_id == contact_id)
    return _build(
        conn,
        sa.or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)),
        stage_changes.c.deal_id.in_(their_deals),
    )


def recent(conn: Connection, limit: int = 10) -> Timeline:
    """The newest entries of any kind, for the dashboard."""
    return _build(conn, sa.true(), sa.true(), limit=limit)
