"""Where the database lives, how people sign in, and which time zone "today" uses.

Everything here is read from the environment each time it's asked for, so tests
can change it with ``monkeypatch.setenv``. Nothing here reads ``.env``: only
``scripts/env.mjs`` does, for the commands that need Supabase.
"""

import os
from pathlib import Path
from typing import Literal

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"

AuthMode = Literal["local", "supabase"]


def auth_mode() -> AuthMode:
    """``local`` with ``ACCOUNTABLE_AUTH=local`` (the tests and ``npm run dev:local``), otherwise ``supabase``.

    Local mode ignores ``DATABASE_URL`` and the Supabase settings even when they're
    set, so the tests never reach Supabase (decision 20).
    """
    return "local" if os.environ.get("ACCOUNTABLE_AUTH") == "local" else "supabase"


def _supabase_setting(name: str) -> str | None:
    if auth_mode() == "local":
        return None
    return os.environ.get(name, "").strip() or None


def database_path() -> Path:
    """The SQLite file: ``ACCOUNTABLE_DB_PATH``, or ``<repo>/data/accountable.db``."""
    configured = os.environ.get("ACCOUNTABLE_DB_PATH")
    return Path(configured).resolve() if configured else DEFAULT_DB_PATH


def _with_psycopg_driver(url: str) -> str:
    """Supabase gives ``postgresql://`` (or ``postgres://``); SQLAlchemy needs the driver named."""
    for scheme in ("postgresql://", "postgres://"):
        if url.startswith(scheme):
            return "postgresql+psycopg://" + url.removeprefix(scheme)
    return url


def database_url() -> str:
    """``DATABASE_URL`` (Postgres on Supabase) when it's set, otherwise the SQLite file."""
    url = _supabase_setting("DATABASE_URL")
    if url:
        return _with_psycopg_driver(url)
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    return f"sqlite:///{path.as_posix()}"


def supabase_url() -> str | None:
    """The project's address, such as ``https://abcd.supabase.co``, without a trailing slash."""
    url = _supabase_setting("SUPABASE_URL")
    return url.rstrip("/") if url else None


def supabase_publishable_key() -> str | None:
    """The only Supabase key the browser ever holds."""
    return _supabase_setting("SUPABASE_PUBLISHABLE_KEY")


DEFAULT_ALLOWED_HOSTS = ("localhost", "127.0.0.1", "::1")


def allowed_hosts() -> frozenset[str]:
    """The host names the API answers to: this computer's own names, the deployed
    address Render passes as ``RENDER_EXTERNAL_HOSTNAME``, and any in
    ``ACCOUNTABLE_ALLOWED_HOSTS`` (comma-separated)."""
    names = [
        *DEFAULT_ALLOWED_HOSTS,
        os.environ.get("RENDER_EXTERNAL_HOSTNAME", ""),
        *os.environ.get("ACCOUNTABLE_ALLOWED_HOSTS", "").split(","),
    ]
    return frozenset(name.strip().lower() for name in names if name.strip())


def serve_frontend() -> bool:
    """Whether the API also serves the built frontend (``npm start`` and Render)."""
    return os.environ.get("ACCOUNTABLE_SERVE_FRONTEND") == "1"


def timezone_name() -> str | None:
    """An IANA zone such as ``America/Bogota``, or None for the computer's own zone."""
    return os.environ.get("ACCOUNTABLE_TIMEZONE") or None
