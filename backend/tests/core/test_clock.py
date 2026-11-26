from datetime import date, datetime, timezone

import pytest

from backend.core import clock

pytestmark = pytest.mark.real_clock

# 2026-11-26 at 12:00 UTC: already the 27th in Auckland, still the 26th in Los Angeles.
MOMENT = datetime(2026, 11, 26, 12, 0, tzinfo=timezone.utc)


def test_the_time_zone_setting_changes_today(monkeypatch):
    monkeypatch.setattr(clock, "_utc_now", lambda: MOMENT)
    monkeypatch.setenv("ACCOUNTABLE_TIMEZONE", "Pacific/Auckland")
    auckland = clock.today()
    monkeypatch.setenv("ACCOUNTABLE_TIMEZONE", "America/Los_Angeles")
    los_angeles = clock.today()
    assert auckland == date(2026, 11, 27)
    assert los_angeles == date(2026, 11, 26)


def test_unset_it_uses_the_computers_own_zone(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TIMEZONE", raising=False)
    monkeypatch.setattr(clock, "_utc_now", lambda: MOMENT)
    assert clock.now() == MOMENT
    assert clock.now().utcoffset() == MOMENT.astimezone().utcoffset()
    assert clock.today() == MOMENT.astimezone().date()


@pytest.mark.parametrize("zone", [None, "America/Bogota", "Asia/Kolkata"])
def test_now_always_carries_its_offset(monkeypatch, zone):
    if zone:
        monkeypatch.setenv("ACCOUNTABLE_TIMEZONE", zone)
    else:
        monkeypatch.delenv("ACCOUNTABLE_TIMEZONE", raising=False)
    assert clock.now().tzinfo is not None
    assert clock.now().utcoffset() is not None
    assert clock.at(date(2026, 7, 1), 9).utcoffset() is not None
