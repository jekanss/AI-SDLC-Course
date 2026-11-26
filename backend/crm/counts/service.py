import sqlalchemy as sa
from sqlalchemy.engine import Connection

from backend.crm.stages import OPEN_STAGES
from backend.crm.tables import contacts, deals, organizations

from .schemas import Counts


def _count(conn: Connection, table: sa.Table, *where) -> int:
    return conn.execute(sa.select(sa.func.count()).select_from(table).where(*where)).scalar_one()


def counts(conn: Connection) -> Counts:
    """The side menu's counts."""
    return Counts(
        organizations=_count(conn, organizations),
        contacts=_count(conn, contacts),
        deals=_count(conn, deals),
        open_deals=_count(conn, deals, deals.c.stage.in_(OPEN_STAGES)),
    )
