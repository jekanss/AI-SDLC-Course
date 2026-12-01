"""Text sorts character by character on both databases, so "Álvaro" sorts after Z."""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql, sqlite

from backend.core import db
from backend.core.listing import SortKey, order_by

names = sa.table("names", sa.column("id", sa.Integer), sa.column("name", sa.Text))


def _order_sql(dialect) -> str:
    query = sa.select(names.c.id).order_by(*order_by(SortKey(names.c.name, "text"), "asc", names.c.id))
    return str(query.compile(dialect=dialect))


def test_on_postgres_text_sorts_with_the_c_collation():
    sql = _order_sql(postgresql.dialect())
    # The empty values last, then the names, both character by character.
    assert sql.endswith(
        'ORDER BY lower(nullif(names.name, %(nullif_1)s::VARCHAR)) COLLATE "C" IS NULL ASC, '
        'lower(nullif(names.name, %(nullif_1)s::VARCHAR)) COLLATE "C" ASC, names.id ASC'
    )


def test_on_sqlite_the_order_is_unchanged():
    sql = _order_sql(sqlite.dialect())
    assert "COLLATE" not in sql
    assert "lower(nullif(names.name, ?))" in sql


def test_on_sqlite_alvaro_sorts_after_z(make_org):
    from backend.crm.tables import organizations

    for name in ("Álvaro Studio", "zeta Labs", "Acme", "Beta", ""):
        make_org(name)
    key = SortKey(organizations.c.name, "text")
    with db.reading() as conn:
        rows = conn.execute(
            sa.select(organizations.c.name).order_by(*order_by(key, "asc", organizations.c.id))
        ).scalars()
        assert list(rows) == ["Acme", "Beta", "zeta Labs", "Álvaro Studio", ""]
