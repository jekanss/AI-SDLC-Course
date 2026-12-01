"""The dashboard's figures, against small hand-built data sets.

"Today" is Thursday 2026-11-26, so the 12 months are December 2025 to
November 2026. Every expected figure is worked out by hand in the comments.
"""

from datetime import date

import pytest

from backend.core import clock


@pytest.fixture
def figures(make_deal):
    # Open deals:            value × probability
    make_deal("A", stage="new", value=10_000, probability=10)  # 1,000
    make_deal("B", stage="qualified", value=20_000, probability=25)  # 5,000
    make_deal("C", stage="proposal", value=30_001, probability=50)  # 15,000.5
    make_deal("E", stage="proposal", value=1_000, probability=50)  # 500
    make_deal("D", stage="negotiation", value=40_000, probability=75)  # 30,000
    # Won and lost deals, by close date:
    make_deal("W1", stage="won", value=5_000, close_date=date(2025, 12, 1))  # in: December
    make_deal("W2", stage="won", value=7_000, close_date=date(2025, 11, 30))  # out: 13 months ago
    make_deal("W3", stage="won", value=9_000, close_date=date(2026, 11, 26))  # in: November
    make_deal("W4", stage="won", value=11_000, close_date=date(2026, 12, 5))  # out: next month
    make_deal("W5", stage="won", value=3_000, close_date=date(2026, 10, 15))  # in: October
    make_deal("L1", stage="lost", value=1, close_date=date(2026, 11, 2))  # in: November
    make_deal("L2", stage="lost", value=1, close_date=date(2026, 6, 10))  # in: June
    make_deal("L3", stage="lost", value=1, close_date=date(2025, 11, 15))  # out


def test_the_open_totals(client, figures):
    body = client.get("/api/dashboard").json()
    # 10,000 + 20,000 + 30,001 + 1,000 + 40,000
    assert body["open"]["value"] == 101_001
    # 1,000 + 5,000 + 15,000.5 + 500 + 30,000 = 51,500.5, rounded once, half up
    assert body["open"]["expected_revenue"] == 51_501
    assert body["open"]["deals"] == 5
    assert body["open"]["by_stage"] == [
        {"stage": "new", "deals": 1, "value": 10_000, "expected_revenue": 1_000},
        {"stage": "qualified", "deals": 1, "value": 20_000, "expected_revenue": 5_000},
        # 15,000.5 + 500 = 15,500.5, rounded up
        {"stage": "proposal", "deals": 2, "value": 31_001, "expected_revenue": 15_501},
        {"stage": "negotiation", "deals": 1, "value": 40_000, "expected_revenue": 30_000},
    ]


def test_won_this_month_and_last_month(client, figures):
    body = client.get("/api/dashboard").json()
    assert body["this_month"] == {"revenue": 9_000, "deals": 1}  # W3
    assert body["last_month"] == {"revenue": 3_000, "deals": 1}  # W5


def test_the_12_months(client, figures):
    body = client.get("/api/dashboard").json()
    months = {m["month"]: (m["revenue"], m["won"], m["lost"]) for m in body["months"]}
    assert list(months) == [
        "2025-12-01",
        "2026-01-01",
        "2026-02-01",
        "2026-03-01",
        "2026-04-01",
        "2026-05-01",
        "2026-06-01",
        "2026-07-01",
        "2026-08-01",
        "2026-09-01",
        "2026-10-01",
        "2026-11-01",
    ]
    assert months["2025-12-01"] == (5_000, 1, 0)  # W1, won on the 1st
    assert months["2026-06-01"] == (0, 0, 1)  # L2
    assert months["2026-10-01"] == (3_000, 1, 0)  # W5
    assert months["2026-11-01"] == (9_000, 1, 1)  # W3 won today, L1
    assert sum(r for r, _, _ in months.values()) == 17_000  # W2 and W4 left out
    assert body["year"] == {"revenue": 17_000, "won": 3, "lost": 2, "win_rate": 0.6}


def test_the_win_rate_is_null_when_nothing_has_closed(client, make_deal):
    make_deal("Open", stage="proposal")
    body = client.get("/api/dashboard").json()
    assert body["year"] == {"revenue": 0, "won": 0, "lost": 0, "win_rate": None}
    assert body["summary"] == {"open_deals": 1, "open_value": 10_000, "overdue": 0}


def test_the_funnel(client, make_deal, make_stage_change):
    f1 = make_deal("F1", stage="lost", value=1_000)
    for step in (("new", "qualified"), ("qualified", "proposal"), ("proposal", "lost")):
        make_stage_change(f1, *step)  # reaches Proposal
    f2 = make_deal("F2", stage="won", value=2_000)
    make_stage_change(f2, "new", "proposal")
    make_stage_change(f2, "proposal", "won")  # reaches every stage
    make_deal("F3", stage="lost", value=4_000)  # no history: reaches New
    make_deal("F4", stage="negotiation", value=8_000)  # reaches Negotiation
    make_deal("F5", stage="won", value=16_000, created_at=clock.at(date(2025, 10, 26), 9))  # 13 months ago
    body = client.get("/api/dashboard").json()
    assert body["funnel"] == [
        {"stage": "new", "value": 15_000, "deals": 4},  # F1 + F2 + F3 + F4
        {"stage": "qualified", "value": 11_000, "deals": 3},  # F1 + F2 + F4
        {"stage": "proposal", "value": 11_000, "deals": 3},  # F1 + F2 + F4
        {"stage": "negotiation", "value": 10_000, "deals": 2},  # F2 + F4
        {"stage": "won", "value": 2_000, "deals": 1},  # F2
    ]


def test_the_follow_ups_at_their_edges(client, make_org, make_contact, make_deal, make_activity):
    org = make_org("Northwind Labs")
    ana = make_contact("Ana Ruiz", organization_id=org)
    deal = make_deal("Q3 Renewal", organization_id=org, stage="proposal")
    lonely = make_deal("No organization", stage="new")
    make_activity("yesterday", contact_id=ana, follow_up_date=date(2026, 11, 25))
    make_activity("a week ago", type="email", deal_id=lonely, follow_up_date=date(2026, 11, 19))
    make_activity("today", deal_id=deal, follow_up_date=date(2026, 11, 26))
    make_activity("in 7 days", contact_id=ana, follow_up_date=date(2026, 12, 3))
    make_activity("in 8 days", contact_id=ana, follow_up_date=date(2026, 12, 4))
    make_activity("done", contact_id=ana, follow_up_date=date(2026, 11, 20), done=True)
    make_activity("no follow-up", contact_id=ana)
    body = client.get("/api/dashboard").json()
    overdue = body["follow_ups"]["overdue"]
    upcoming = body["follow_ups"]["upcoming"]
    assert [f["description"] for f in overdue] == ["a week ago", "yesterday"]
    assert [f["description"] for f in upcoming] == ["today", "in 7 days"]
    assert overdue[1]["record"] == {
        "kind": "contact",
        "id": ana,
        "name": "Ana Ruiz",
        "organization": {"id": org, "name": "Northwind Labs"},
    }
    assert overdue[0]["record"] == {"kind": "deal", "id": lonely, "name": "No organization", "organization": None}
    assert overdue[0]["type"] == "email" and overdue[0]["follow_up_date"] == "2026-11-19"
    assert upcoming[0]["record"]["organization"] == {"id": org, "name": "Northwind Labs"}
    assert body["summary"]["overdue"] == 2
    assert {e["created_by"]["name"] for e in body["recent"] if e["kind"] == "activity"} == {"Sample data"}


def test_the_summary_line(client, figures, make_contact, make_activity):
    make_activity("late", contact_id=make_contact(), follow_up_date=date(2026, 11, 1))
    body = client.get("/api/dashboard").json()
    assert body["summary"] == {"open_deals": 5, "open_value": 101_001, "overdue": 1}
    assert body["today"] == "2026-11-26"


def test_the_figures_follow_a_won_deal_and_a_new_follow_up(client, figures, make_contact):
    before = client.get("/api/dashboard").json()
    d = next(c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == "negotiation")["cards"][0]
    client.post(f"/api/deals/{d['id']}/move", json={"stage": "won", "index": 0})
    client.patch(f"/api/deals/{d['id']}", json={"close_date": "2026-11-26"})
    client.post(
        "/api/activities",
        json={"contact_id": make_contact(), "description": "Call back", "follow_up_date": "2026-11-27"},
    )
    after = client.get("/api/dashboard").json()
    assert after["this_month"] == {"revenue": 9_000 + 40_000, "deals": 2}
    assert after["open"]["value"] == before["open"]["value"] - 40_000
    assert after["open"]["deals"] == 4
    assert after["year"]["won"] == 4
    assert [f["description"] for f in after["follow_ups"]["upcoming"]] == ["Call back"]
    # The newest entries: the follow-up just logged, then the move to Won.
    assert [e["kind"] for e in after["recent"][:2]] == ["activity", "stage_change"]
    assert after["recent"][1]["to_stage"] == "won"
