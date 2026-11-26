"""Brings a database up to date with the migrations, through Alembic's Python API."""

from alembic import command
from alembic.config import Config
from sqlalchemy.engine import Engine

from .config import REPO_ROOT


def alembic_config() -> Config:
    cfg = Config(str(REPO_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(REPO_ROOT / "backend" / "migrations"))
    return cfg


def upgrade(engine: Engine) -> None:
    """Run every migration up to the latest, in one transaction."""
    cfg = alembic_config()
    with engine.begin() as conn:
        cfg.attributes["connection"] = conn
        command.upgrade(cfg, "head")
