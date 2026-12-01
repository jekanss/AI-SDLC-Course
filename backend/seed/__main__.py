"""``python -m backend.seed`` brings the database up to date, then replaces all the data.

With Supabase's settings it seeds Supabase, after naming the project and asking
first, since that replaces the data the whole team shares. With ``--local``, or
without the settings, it seeds the local SQLite file and asks nothing.

With ``--if-missing``, it seeds only a database with no records yet, so it
replaces nothing and asks nothing (``npm run dev`` uses it). It never changes
the schema and never deletes the file, so it can run while the app is running:
the app shows the new data after a refresh.
"""

import argparse
import os

import sqlalchemy as sa

from backend.core import clock, config, db, migrate
from backend.seed.crm import SIZES, delete_all, has_records, seed_crm

QUESTION = "This replaces the data the whole team shares. Type yes to go on."


def run(size: str = "sample", if_missing: bool = False) -> bool:
    """Seeds the configured database. Returns False when ``if_missing`` left it alone."""
    engine = db.engine()
    migrate.upgrade(engine)
    with db.transaction() as conn:
        if if_missing and has_records(conn):
            return False
        delete_all(conn)
        seed_crm(conn, clock.today(), size)
    return True


def _shared_database() -> str | None:
    """The Supabase project's address when the data lives there, otherwise None."""
    url = sa.make_url(config.database_url())
    if db.is_sqlite(url):
        return None
    return config.supabase_url() or url.host or "DATABASE_URL"


def _confirmed(project: str) -> bool:
    print(f"This seeds the Supabase project at {project}.")
    try:
        answer = input(f"{QUESTION}\n> ")
    except EOFError:
        answer = ""
    return answer.strip() == "yes"


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m backend.seed")
    parser.add_argument("--local", action="store_true", help="seed the local SQLite file, never Supabase")
    parser.add_argument("--if-missing", action="store_true", help="seed only an empty database")
    parser.add_argument("--size", choices=tuple(SIZES), default="sample")
    args = parser.parse_args(argv)

    if args.local:
        # Local mode ignores DATABASE_URL and the Supabase settings (backend/core/config.py).
        os.environ["ACCOUNTABLE_AUTH"] = "local"
    project = _shared_database()
    if project and not args.if_missing and not _confirmed(project):
        print("Nothing was changed.")
        raise SystemExit(1)

    if run(args.size, args.if_missing):
        print(f"Seeded the {args.size} data.")
    else:
        print("The database already has records, so it was left as it is.")
    db.dispose_engines()


if __name__ == "__main__":
    main()
