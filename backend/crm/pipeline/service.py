import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.core import clock
from backend.core.schemas import ref
from backend.core.users import Person
from backend.crm import rules
from backend.crm.deals import service as deals_service
from backend.crm.stages import OPEN_STAGES, STAGES
from backend.crm.tables import contacts, deals, organizations

from .schemas import Board, BoardTotals, Card, Column, Moved

_org = organizations.alias("org")
_person = contacts.alias("person")


def board(conn: Connection) -> Board:
    """Every deal by column, in order, with the totals of each column and of the board."""
    today = clock.today()
    rows = conn.execute(
        sa.select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value,
            deals.c.probability,
            deals.c.close_date,
            deals.c.organization_id,
            deals.c.contact_id,
            _org.c.name.label("organization_name"),
            _person.c.name.label("contact_name"),
        )
        .select_from(
            deals.outerjoin(_org, deals.c.organization_id == _org.c.id).outerjoin(
                _person, deals.c.contact_id == _person.c.id
            )
        )
        .order_by(deals.c.position, deals.c.id)
    ).all()

    by_stage: dict[str, list] = {stage: [] for stage in STAGES}
    for r in rows:
        by_stage[r.stage].append(r)

    columns = []
    for stage in STAGES:
        stage_rows = by_stage[stage]
        columns.append(
            Column(
                stage=stage,
                count=len(stage_rows),
                total_value=sum(r.value for r in stage_rows),
                expected_revenue=rules.expected_revenue((r.value, r.probability) for r in stage_rows),
                cards=[
                    Card(
                        id=r.id,
                        name=r.name,
                        value=r.value,
                        probability=r.probability,
                        close_date=r.close_date,
                        late=rules.is_late(r.stage, r.close_date, today),
                        organization=ref(r.organization_id, r.organization_name),
                        contact=ref(r.contact_id, r.contact_name),
                    )
                    for r in stage_rows
                ],
            )
        )

    open_rows = [r for stage in OPEN_STAGES for r in by_stage[stage]]
    return Board(
        today=today,
        columns=columns,
        totals=BoardTotals(
            open_value=sum(r.value for r in open_rows),
            expected_revenue=rules.expected_revenue((r.value, r.probability) for r in open_rows),
            open_deals=len(open_rows),
        ),
    )


def move(conn: Connection, deal_id: int, stage: str, index: int, person: Person) -> Moved:
    notice = deals_service.move(conn, deal_id, stage, index, person)
    return Moved(board=board(conn), notice=notice)
