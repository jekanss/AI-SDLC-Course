"""Everything the dashboard shows, in one response."""

from collections import defaultdict
from datetime import timedelta

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.core import clock
from backend.core.schemas import ref
from backend.crm import rules
from backend.crm.activities import timeline
from backend.crm.stages import FUNNEL_STAGES, OPEN_STAGES
from backend.crm.tables import activities, contacts, deals, organizations, stage_changes

from .schemas import (
    Dashboard,
    FollowUp,
    FollowUpRecord,
    FollowUps,
    FunnelBand,
    Month,
    MonthWon,
    OpenPipeline,
    StageTotal,
    Summary,
    Year,
)


def _open_pipeline(conn: Connection) -> OpenPipeline:
    rows = conn.execute(
        sa.select(deals.c.stage, deals.c.value, deals.c.probability).where(
            deals.c.stage.in_(OPEN_STAGES)
        )
    ).all()
    by_stage = []
    for stage in OPEN_STAGES:
        stage_rows = [r for r in rows if r.stage == stage]
        by_stage.append(
            StageTotal(
                stage=stage,
                deals=len(stage_rows),
                value=sum(r.value for r in stage_rows),
                expected_revenue=rules.expected_revenue((r.value, r.probability) for r in stage_rows),
            )
        )
    return OpenPipeline(
        value=sum(r.value for r in rows),
        expected_revenue=rules.expected_revenue((r.value, r.probability) for r in rows),
        deals=len(rows),
        by_stage=by_stage,
    )


def _months(conn: Connection, today) -> list[Month]:
    """Won and lost deals counted by their close date (decision 7)."""
    months = rules.last_12_months(today)
    end = rules.add_months(today, 1)
    rows = conn.execute(
        sa.select(deals.c.stage, deals.c.value, deals.c.close_date).where(
            deals.c.stage.in_(("won", "lost")),
            deals.c.close_date >= months[0],
            deals.c.close_date < end,
        )
    ).all()
    revenue: dict = defaultdict(int)
    won: dict = defaultdict(int)
    lost: dict = defaultdict(int)
    for r in rows:
        month = r.close_date.replace(day=1)
        if r.stage == "won":
            revenue[month] += r.value
            won[month] += 1
        else:
            lost[month] += 1
    return [Month(month=m, revenue=revenue[m], won=won[m], lost=lost[m]) for m in months]


def _funnel(conn: Connection, today) -> list[FunnelBand]:
    """How much value reaches each stage, for deals created in the last 12 months (decision 8)."""
    start = rules.last_12_months(today)[0]
    rows = conn.execute(sa.select(deals.c.id, deals.c.stage, deals.c.value, deals.c.created_at)).all()
    recent = [r for r in rows if r.created_at.date() >= start]
    history: dict[int, list[tuple[str, str]]] = defaultdict(list)
    if recent:
        for change in conn.execute(
            sa.select(stage_changes.c.deal_id, stage_changes.c.from_stage, stage_changes.c.to_stage)
        ):
            history[change.deal_id].append((change.from_stage, change.to_stage))
    values = [0] * len(FUNNEL_STAGES)
    counts = [0] * len(FUNNEL_STAGES)
    for r in recent:
        reached = rules.funnel_reach(r.stage, history[r.id])
        for i in range(reached + 1):
            values[i] += r.value
            counts[i] += 1
    return [
        FunnelBand(stage=stage, value=values[i], deals=counts[i])
        for i, stage in enumerate(FUNNEL_STAGES)
    ]


def _follow_ups(conn: Connection, today) -> FollowUps:
    person = contacts.alias("person")
    person_org = organizations.alias("person_org")
    sale = deals.alias("sale")
    sale_org = organizations.alias("sale_org")
    rows = conn.execute(
        sa.select(
            activities.c.id,
            activities.c.type,
            activities.c.description,
            activities.c.follow_up_date,
            activities.c.done,
            activities.c.contact_id,
            activities.c.deal_id,
            person.c.name.label("contact_name"),
            person.c.organization_id.label("contact_org_id"),
            person_org.c.name.label("contact_org_name"),
            sale.c.name.label("deal_name"),
            sale.c.organization_id.label("deal_org_id"),
            sale_org.c.name.label("deal_org_name"),
        )
        .select_from(
            activities.outerjoin(person, activities.c.contact_id == person.c.id)
            .outerjoin(person_org, person.c.organization_id == person_org.c.id)
            .outerjoin(sale, activities.c.deal_id == sale.c.id)
            .outerjoin(sale_org, sale.c.organization_id == sale_org.c.id)
        )
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=rules.UPCOMING_DAYS),
        )
        .order_by(activities.c.follow_up_date, activities.c.created_at, activities.c.id)
    ).all()
    lists: dict[str, list[FollowUp]] = {"overdue": [], "upcoming": []}
    for r in rows:
        state = rules.follow_up_state(r.follow_up_date, r.done, today)
        if state is None:
            continue
        if r.contact_id is not None:
            record = FollowUpRecord(
                kind="contact",
                id=r.contact_id,
                name=r.contact_name,
                organization=ref(r.contact_org_id, r.contact_org_name),
            )
        else:
            record = FollowUpRecord(
                kind="deal",
                id=r.deal_id,
                name=r.deal_name,
                organization=ref(r.deal_org_id, r.deal_org_name),
            )
        lists[state].append(
            FollowUp(
                id=r.id,
                type=r.type,
                description=r.description,
                follow_up_date=r.follow_up_date,
                record=record,
            )
        )
    return FollowUps(**lists)


def dashboard(conn: Connection) -> Dashboard:
    today = clock.today()
    open_pipeline = _open_pipeline(conn)
    months = _months(conn, today)
    follow_ups = _follow_ups(conn, today)
    won = sum(m.won for m in months)
    lost = sum(m.lost for m in months)
    return Dashboard(
        today=today,
        summary=Summary(
            open_deals=open_pipeline.deals,
            open_value=open_pipeline.value,
            overdue=len(follow_ups.overdue),
        ),
        open=open_pipeline,
        this_month=MonthWon(revenue=months[-1].revenue, deals=months[-1].won),
        last_month=MonthWon(revenue=months[-2].revenue, deals=months[-2].won),
        year=Year(
            revenue=sum(m.revenue for m in months),
            won=won,
            lost=lost,
            win_rate=won / (won + lost) if won + lost else None,
        ),
        months=months,
        funnel=_funnel(conn, today),
        follow_ups=follow_ups,
        recent=timeline.recent(conn, 10).entries,
    )
