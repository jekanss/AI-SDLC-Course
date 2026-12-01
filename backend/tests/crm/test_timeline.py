"""Timelines, newest first, and which timeline an entry belongs to (decision 9)."""

from datetime import UTC, date, datetime

from backend.core import clock, db
from backend.crm.activities import timeline


def _at(day: int, hour: int) -> datetime:
    return clock.at(date(2026, 11, day), hour)


def _summary(entries: list[dict]) -> list[tuple]:
    return [(e["kind"], e.get("description") or f"{e['from_stage']}->{e['to_stage']}", e["date"]) for e in entries]


def test_a_deals_timeline_is_newest_first_by_day_then_by_creation_time(
    client, make_deal, make_activity, make_stage_change
):
    deal = make_deal("Q3 Renewal", stage="proposal")
    make_activity("older day", deal_id=deal, occurred_on=date(2026, 11, 20), created_at=_at(25, 9))
    make_activity("morning", deal_id=deal, occurred_on=date(2026, 11, 24), created_at=_at(24, 9))
    make_activity("afternoon", deal_id=deal, occurred_on=date(2026, 11, 24), created_at=_at(24, 15))
    make_stage_change(deal, "qualified", "proposal", changed_at=_at(24, 12))
    make_stage_change(deal, "new", "qualified", changed_at=_at(22, 10))
    body = client.get(f"/api/deals/{deal}/timeline").json()
    assert body["today"] == "2026-11-26"
    assert _summary(body["entries"]) == [
        ("activity", "afternoon", "2026-11-24"),
        ("stage_change", "qualified->proposal", "2026-11-24"),
        ("activity", "morning", "2026-11-24"),
        ("stage_change", "new->qualified", "2026-11-22"),
        ("activity", "older day", "2026-11-20"),
    ]
    change = body["entries"][1]
    assert change["deal"] == {"id": deal, "name": "Q3 Renewal"}
    assert set(change) == {"kind", "id", "date", "changed_at", "from_stage", "to_stage", "deal"}


def test_a_contacts_timeline_includes_the_deals_where_it_is_the_main_contact(
    client, make_contact, make_deal, make_activity, make_stage_change
):
    ana = make_contact("Ana Ruiz")
    other = make_contact("Ben Okafor")
    deal = make_deal("Q3 Renewal", contact_id=ana)
    not_hers = make_deal("Elsewhere", contact_id=other)
    make_activity("her own note", contact_id=ana, occurred_on=date(2026, 11, 25))
    make_activity("on her deal", deal_id=deal, occurred_on=date(2026, 11, 24))
    make_stage_change(deal, "new", "qualified", changed_at=_at(23, 10))
    make_activity("not hers", deal_id=not_hers)
    make_activity("Ben's", contact_id=other)
    entries = client.get(f"/api/contacts/{ana}/timeline").json()["entries"]
    assert [e.get("description") or e["kind"] for e in entries] == [
        "her own note",
        "on her deal",
        "stage_change",
    ]
    assert entries[1]["deal"] == {"id": deal, "name": "Q3 Renewal"}
    assert entries[0]["deal"] is None and entries[0]["contact"] == {"id": ana, "name": "Ana Ruiz"}


def test_changing_a_deals_main_contact_moves_its_entries(client, make_contact, make_deal, make_activity):
    ana, ben = make_contact("Ana Ruiz"), make_contact("Ben Okafor")
    deal = make_deal("Q3 Renewal", contact_id=ana, stage="proposal")
    make_activity("on the deal", deal_id=deal)
    client.patch(f"/api/deals/{deal}", json={"stage": "negotiation"})
    assert len(client.get(f"/api/contacts/{ana}/timeline").json()["entries"]) == 2
    client.patch(f"/api/deals/{deal}", json={"contact_id": ben})
    assert client.get(f"/api/contacts/{ana}/timeline").json()["entries"] == []
    moved = client.get(f"/api/contacts/{ben}/timeline").json()["entries"]
    assert [e["kind"] for e in moved] == ["stage_change", "activity"]


def test_recent_activity_is_the_10_newest_entries_of_any_kind(
    engine, make_contact, make_deal, make_activity, make_stage_change
):
    contact = make_contact()
    deal = make_deal(stage="proposal")
    for day in range(1, 9):
        make_activity(f"day {day}", contact_id=contact, occurred_on=date(2026, 11, day), created_at=_at(day, 9))
    for day in range(9, 13):
        make_stage_change(deal, "new", "proposal", changed_at=_at(day, 10))
    make_activity("on the deal", deal_id=deal, occurred_on=date(2026, 11, 13), created_at=_at(13, 9))
    with db.transaction() as conn:
        entries = timeline.recent(conn).entries
    assert len(entries) == 10
    assert entries[0].kind == "activity" and entries[0].description == "on the deal"
    assert [e.date.day for e in entries] == [13, 12, 11, 10, 9, 8, 7, 6, 5, 4]
    assert {e.kind for e in entries} == {"activity", "stage_change"}
    assert entries[0].created_by.model_dump() == {"id": "sample-data", "name": "Sample data"}


def test_an_unknown_record_has_no_timeline(client):
    assert client.get("/api/contacts/999/timeline").status_code == 404
    assert client.get("/api/deals/999/timeline").status_code == 404


def test_times_keep_their_offset(client, make_deal, make_stage_change):
    deal = make_deal()
    make_stage_change(deal, "new", "won", changed_at=datetime(2026, 11, 26, 3, 0, tzinfo=UTC))
    entry = client.get(f"/api/deals/{deal}/timeline").json()["entries"][0]
    # Stored with its own offset, its day is the day it was in that offset.
    assert entry["changed_at"] in ("2026-11-26T03:00:00Z", "2026-11-26T03:00:00+00:00")
    assert entry["date"] == "2026-11-26"
