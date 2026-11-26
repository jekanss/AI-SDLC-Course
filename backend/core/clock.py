"""The only code that reads the clock.

Other code calls ``clock.today()`` and ``clock.now()`` through the module, so
tests can patch ``_utc_now`` to fix the moment.
"""

from datetime import date, datetime, time, timezone, tzinfo
from zoneinfo import ZoneInfo

from . import config


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def zone() -> tzinfo | None:
    """The configured zone, or None for the computer's own."""
    name = config.timezone_name()
    return ZoneInfo(name) if name else None


def now() -> datetime:
    """The current moment, always with its offset."""
    return _utc_now().astimezone(zone())


def today() -> date:
    return now().date()


def at(day: date, hour: int = 0, minute: int = 0, second: int = 0) -> datetime:
    """A wall-clock time on ``day`` in the app's zone, with the offset of that day."""
    naive = datetime.combine(day, time(hour, minute, second))
    tz = zone()
    return naive.replace(tzinfo=tz) if tz else naive.astimezone()
