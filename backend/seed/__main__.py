"""``python -m backend.seed`` brings the database up to date, then replaces all the data.

With ``--if-missing``, it seeds only a database with no records yet. It never
changes the schema and never deletes the file, so it can run while the app is
running: the app shows the new data after a refresh.
"""

import argparse

from backend.core import clock, db, migrate
from backend.seed.crm import SIZES, delete_all, has_records, seed_crm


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


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m backend.seed")
    parser.add_argument("--if-missing", action="store_true", help="seed only an empty database")
    parser.add_argument("--size", choices=tuple(SIZES), default="sample")
    args = parser.parse_args(argv)

    if run(args.size, args.if_missing):
        print(f"Seeded the {args.size} data.")
    else:
        print("The database already has records, so it was left as it is.")
    db.dispose_engines()


if __name__ == "__main__":
    main()
