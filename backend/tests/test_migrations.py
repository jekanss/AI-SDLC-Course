"""The migrations build exactly the schema in tables.py, running them again changes
nothing, and 0002 carries a database holding the MVP's data."""

import io
import shutil
import types

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory
from sqlalchemy import event

from backend.core import clock, db, migrate
from backend.crm.tables import metadata

TABLES = ("users", "organizations", "contacts", "deals", "activities", "stage_changes")


def _diff(engine) -> list:
    with engine.connect() as conn:
        context = MigrationContext.configure(conn, opts={"compare_type": True})
        return compare_metadata(context, metadata)


def _counts(engine) -> dict[str, int]:
    with engine.connect() as conn:
        return {
            name: conn.execute(sa.select(sa.func.count()).select_from(sa.table(name))).scalar_one() for name in TABLES
        }


def test_an_empty_database_brought_up_to_date_matches_tables_py(engine):
    assert _diff(engine) == []


def test_running_the_migrations_again_keeps_every_record(engine, make_org, make_contact, make_deal, make_activity):
    org_id = make_org()
    contact_id = make_contact(organization_id=org_id)
    make_deal(organization_id=org_id, contact_id=contact_id)
    make_activity(contact_id=contact_id)
    before = _counts(engine)
    with engine.connect() as conn:
        version = conn.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one()
    assert before["deals"] > 0

    migrate.upgrade(engine)

    assert _counts(engine) == before
    with engine.connect() as conn:
        assert conn.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one() == version
    assert _diff(engine) == []


def test_sqlite_settings_are_applied_only_to_a_sqlite_url():
    sqlite_engine = db.create_engine("sqlite://")
    assert event.contains(sqlite_engine, "begin", db._on_begin)
    assert event.contains(sqlite_engine, "connect", db._on_connect)

    # A Postgres engine, built without its driver, gets none of them.
    fake_driver = types.SimpleNamespace(
        paramstyle="format", __version__="1.31.2", Error=Exception, threadsafety=2, apilevel="2.0"
    )
    postgres = db.create_engine("postgresql+pg8000://user@localhost/accountable", module=fake_driver)
    assert not event.contains(postgres, "begin", db._on_begin)
    assert not event.contains(postgres, "connect", db._on_connect)
    assert db.is_sqlite("sqlite:///x.db") and not db.is_sqlite("postgresql://u@h/db")


# ---------------------------------------------------------------- 0002: people


def _migrate(engine, revision: str, *, down: bool = False) -> None:
    cfg = migrate.alembic_config()
    with db.schema_change(engine) as conn:
        cfg.attributes["connection"] = conn
        (command.downgrade if down else command.upgrade)(cfg, revision)


def _insert(conn, table: str, rows: list[dict]) -> None:
    columns = sa.table(table, *(sa.column(name) for name in rows[0]))
    conn.execute(columns.insert(), rows)


def _mvp_database(engine) -> None:
    """A database at 0001, holding records as the MVP saved them: dates and times as ISO text."""
    _migrate(engine, "0001")
    stamps = {"created_at": clock.now().isoformat(), "updated_at": clock.now().isoformat()}
    with engine.begin() as conn:
        _insert(conn, "organizations", [{"id": 1, "name": "Ålborg Fjord Freight", "search_text": "", **stamps}])
        _insert(
            conn,
            "contacts",
            [
                {"id": 1, "name": "Álvaro PEÑA", "status": "lead", "search_text": "", **stamps},
                {"id": 2, "name": "Ana Ruiz", "status": "customer", "search_text": "", **stamps},
            ],
        )
        deal = {"id": 1, "name": "Q3 Renewal", "stage": "new", "value": 1000, "probability": 10}
        _insert(conn, "deals", [{**deal, "close_date": "2026-12-05", "position": 0, "search_text": "", **stamps}])
        activity = {"id": 1, "type": "call", "contact_id": 1, "description": "Called."}
        _insert(conn, "activities", [{**activity, "occurred_on": "2026-11-26", "done": False, **stamps}])


def _sqlite_engine(path):
    return db.create_engine(f"sqlite:///{path.as_posix()}")


def _built_once(path, build) -> None:
    """Builds the file at ``path``, then closes it, so the file alone is complete and can be copied."""
    engine = _sqlite_engine(path)
    try:
        build(engine)
    finally:
        engine.dispose()


@pytest.fixture(scope="module")
def mvp_at_head(tmp_path_factory):
    """The MVP's records, brought up to date by 0002, built once for the module."""
    path = tmp_path_factory.mktemp("mvp") / "head.db"

    def build(engine):
        _mvp_database(engine)
        _migrate(engine, "head")

    _built_once(path, build)
    return path


@pytest.fixture(scope="module")
def mvp_back_at_0001(tmp_path_factory, mvp_at_head):
    """That database, taken back down to 0001."""
    path = tmp_path_factory.mktemp("mvp") / "down.db"
    shutil.copyfile(mvp_at_head, path)
    _built_once(path, lambda engine: _migrate(engine, "0001", down=True))
    return path


@pytest.fixture
def copy_of(tmp_path):
    """An engine on this test's own copy of a database file."""
    engines = []

    def make(path):
        target = tmp_path / path.name
        shutil.copyfile(path, target)
        engines.append(_sqlite_engine(target))
        return engines[-1]

    yield make
    for engine in engines:
        engine.dispose()


def test_0002_gives_every_existing_record_the_sample_data_as_its_author(copy_of, mvp_at_head):
    engine = copy_of(mvp_at_head)
    with engine.connect() as conn:
        for table in ("organizations", "contacts", "deals", "activities"):
            authors = conn.execute(sa.text(f"SELECT DISTINCT created_by, updated_by FROM {table}")).all()
            assert authors == [("sample-data", "sample-data")], table
        names = conn.execute(sa.text("SELECT name, name_search FROM contacts ORDER BY id")).all()
        assert names == [("Álvaro PEÑA", "alvaro pena"), ("Ana Ruiz", "ana ruiz")]
        assert conn.execute(sa.text("SELECT name_search FROM organizations")).scalar_one() == "alborg fjord freight"
        assert conn.execute(sa.text("SELECT name_search FROM deals")).scalar_one() == "q3 renewal"
        assert conn.execute(sa.text("SELECT id, name, email FROM users")).all() == [("sample-data", "Sample data", "")]
    assert _diff(engine) == []


def test_after_0002_the_authors_are_required_and_must_be_people(copy_of, mvp_at_head):
    from sqlalchemy.exc import IntegrityError

    engine = copy_of(mvp_at_head)
    for author in (None, "nobody"):
        with pytest.raises(IntegrityError), engine.begin() as conn:
            conn.execute(sa.text("UPDATE organizations SET updated_by = :author"), {"author": author})


def test_0002_goes_back_down_cleanly(copy_of, mvp_back_at_0001):
    engine = copy_of(mvp_back_at_0001)
    inspector = sa.inspect(engine)
    assert "users" not in inspector.get_table_names()
    for table in ("organizations", "contacts", "deals", "activities"):
        columns = {c["name"] for c in inspector.get_columns(table)}
        assert not columns & {"created_by", "updated_by", "name_search"}, table
    with engine.connect() as conn:
        assert conn.execute(sa.text("SELECT name FROM contacts ORDER BY id")).scalars().all() == [
            "Álvaro PEÑA",
            "Ana Ruiz",
        ]
        assert conn.exec_driver_sql("SELECT count(*) FROM activities").scalar_one() == 1


@pytest.fixture(scope="module")
def mvp_up_again(tmp_path_factory, mvp_back_at_0001):
    """Taken down to 0001, then brought up to date again."""
    path = tmp_path_factory.mktemp("mvp") / "up-again.db"
    shutil.copyfile(mvp_back_at_0001, path)
    _built_once(path, lambda engine: _migrate(engine, "head"))
    return path


def test_after_going_down_0002_comes_back_up(copy_of, mvp_up_again):
    assert _diff(copy_of(mvp_up_again)) == []


@pytest.fixture(scope="module")
def linked_mvp_upgraded_by_the_app(tmp_path_factory):
    """The MVP's records, linked to each other, brought up to date by the app's own ``migrate.upgrade``."""
    path = tmp_path_factory.mktemp("mvp") / "linked.db"

    def build(engine):
        _mvp_database(engine)
        with engine.begin() as conn:
            conn.exec_driver_sql("UPDATE contacts SET organization_id = 1")
            conn.exec_driver_sql("UPDATE deals SET organization_id = 1, contact_id = 2")
            conn.exec_driver_sql(
                "INSERT INTO stage_changes (deal_id, from_stage, to_stage, changed_at) "
                "VALUES (1, 'new', 'qualified', '2026-11-26T10:00:00-05:00')"
            )
        migrate.upgrade(engine)

    _built_once(path, build)
    return path


def test_0002_through_the_apps_own_upgrade_keeps_activities_and_links(copy_of, linked_mvp_upgraded_by_the_app):
    """Batch mode rebuilds each table on SQLite; foreign keys must not delete or unlink rows meanwhile."""
    engine = copy_of(linked_mvp_upgraded_by_the_app)
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT count(*) FROM activities").scalar_one() == 1
        assert conn.exec_driver_sql("SELECT count(*) FROM stage_changes").scalar_one() == 1
        assert conn.exec_driver_sql("SELECT organization_id, contact_id FROM deals").one() == (1, 2)
        assert set(conn.exec_driver_sql("SELECT organization_id FROM contacts").scalars()) == {1}
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1


def test_0001_renders_as_sql_postgres_accepts():
    """The tests run on SQLite, which takes `DEFAULT 0` for a boolean. Postgres refuses it."""
    cfg = Config()
    cfg.set_main_option("script_location", "backend/migrations")
    out = io.StringIO()
    context = MigrationContext.configure(dialect_name="postgresql", opts={"as_sql": True, "output_buffer": out})
    with Operations.context(context):
        ScriptDirectory.from_config(cfg).get_revision("0001").module.upgrade()
    assert "done BOOLEAN DEFAULT false NOT NULL" in out.getvalue()
