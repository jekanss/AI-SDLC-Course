"""Where the database lives, and which time zone "today" uses.

Everything here is read from the environment each time it's asked for, so tests
can change it with ``monkeypatch.setenv``.
"""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"


def database_path() -> Path:
    """The SQLite file: ``ACCOUNTABLE_DB_PATH``, or ``<repo>/data/accountable.db``."""
    configured = os.environ.get("ACCOUNTABLE_DB_PATH")
    return Path(configured).resolve() if configured else DEFAULT_DB_PATH


def database_url() -> str:
    """``ACCOUNTABLE_DATABASE_URL`` when it's set (Postgres later), otherwise SQLite."""
    url = os.environ.get("ACCOUNTABLE_DATABASE_URL")
    if url:
        return url
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    return f"sqlite:///{path.as_posix()}"


DEFAULT_ALLOWED_HOSTS = ("localhost", "127.0.0.1", "::1")


def allowed_hosts() -> frozenset[str]:
    """The host names the API answers to: this computer's own names, or
    ``ACCOUNTABLE_ALLOWED_HOSTS`` (comma-separated) once it's deployed."""
    configured = os.environ.get("ACCOUNTABLE_ALLOWED_HOSTS")
    names = configured.split(",") if configured else DEFAULT_ALLOWED_HOSTS
    return frozenset(name.strip().lower() for name in names if name.strip())


def timezone_name() -> str | None:
    """An IANA zone such as ``America/Bogota``, or None for the computer's own zone."""
    return os.environ.get("ACCOUNTABLE_TIMEZONE") or None
