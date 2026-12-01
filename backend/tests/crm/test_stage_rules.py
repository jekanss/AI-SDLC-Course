"""Changing a deal's stage in the form: probability, history, contact and place."""

from datetime import date

import sqlalchemy as sa

from backend.core import db
from backend.crm.tables import deals, stage_changes
from backend.tests.conftest import SAM

TODAY = "2026-11-26"


def _history(deal_id: int) -> list[tuple[str, str]]:
    with db.engine().connect() as conn:
        return [
            (r.from_stage, r.to_stage)
            for r in conn.execute(
                sa.select(stage_changes).where(stage_changes.c.deal_id == deal_id).order_by(stage_changes.c.id)
            )
        ]


def _column(stage: str) -> list[int]:
    with db.engine().connect() as conn:
        return list(conn.scalars(sa.select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position)))


def test_a_stage_change_sets_the_usual_probability_adds_a_row_and_goes_to_the_top(client, make_deal):
    make_deal("Already there", stage="negotiation")
    deal = make_deal("Moving", stage="proposal")
    r = client.patch(f"/api/deals/{deal}", json={"stage": "negotiation"})
    assert r.status_code == 200
    assert r.json()["deal"]["probability"] == 75
    assert _history(deal) == [("proposal", "negotiation")]
    assert _column("negotiation")[0] == deal
    assert _column("proposal") == []


def test_a_probability_that_is_sent_and_differs_is_kept(client, make_deal):
    deal = make_deal("Moving", stage="proposal")  # 50%
    body = client.patch(f"/api/deals/{deal}", json={"stage": "negotiation", "probability": 60}).json()
    assert body["deal"]["probability"] == 60
    # The same figure the deal already had isn't "different", so the usual one wins.
    deal2 = make_deal("Moving too", stage="proposal")
    body = client.patch(f"/api/deals/{deal2}", json={"stage": "negotiation", "probability": 50}).json()
    assert body["deal"]["probability"] == 75


def test_an_update_without_a_stage_change_adds_no_row(client, make_deal):
    deal = make_deal("Steady", stage="proposal")
    client.patch(f"/api/deals/{deal}", json={"stage": "proposal", "name": "Still steady"})
    client.patch(f"/api/deals/{deal}", json={"value": 99})
    assert _history(deal) == []


def test_a_probability_set_by_hand_is_kept_until_the_next_stage_change(client, make_deal):
    deal = make_deal("Hand", stage="proposal")
    client.patch(f"/api/deals/{deal}", json={"probability": 65})
    assert client.patch(f"/api/deals/{deal}", json={"name": "Hand 2"}).json()["deal"]["probability"] == 65
    assert client.patch(f"/api/deals/{deal}", json={"stage": "negotiation"}).json()["deal"]["probability"] == 75


def test_moving_to_won_makes_the_main_contact_a_customer(client, make_contact, make_deal):
    contact = make_contact("Ana Ruiz", status="qualified")
    deal = make_deal("Big one", stage="negotiation", contact_id=contact)
    body = client.patch(f"/api/deals/{deal}", json={"stage": "won"}).json()
    assert body["notice"]["became_customer"] == {"id": contact, "name": "Ana Ruiz"}
    assert body["deal"]["probability"] == 100
    customer = client.get(f"/api/contacts/{contact}").json()
    assert customer["status"] == "customer"
    assert customer["updated_by"] == {"id": SAM.id, "name": "Sam Taylor"}


def test_creating_a_deal_in_won_does_the_same(client, make_contact):
    contact = make_contact("Ana Ruiz")
    body = client.post(
        "/api/deals",
        json={"name": "Signed", "stage": "won", "contact_id": contact, "value": 5, "close_date": TODAY},
    ).json()
    assert body["notice"]["became_customer"] == {"id": contact, "name": "Ana Ruiz"}
    assert client.get(f"/api/contacts/{contact}").json()["status"] == "customer"
    assert _history(body["deal"]["id"]) == []


def test_leaving_won_keeps_the_contact_a_customer(client, make_contact, make_deal):
    contact = make_contact("Ana Ruiz")
    deal = make_deal("Wobbly", stage="negotiation", contact_id=contact)
    client.patch(f"/api/deals/{deal}", json={"stage": "won"})
    body = client.patch(f"/api/deals/{deal}", json={"stage": "negotiation"}).json()
    assert body["notice"]["became_customer"] is None
    assert client.get(f"/api/contacts/{contact}").json()["status"] == "customer"
    assert _history(deal) == [("negotiation", "won"), ("won", "negotiation")]


def test_a_won_deal_with_no_main_contact_changes_no_contact(client, make_contact, make_deal):
    bystander = make_contact("Bystander")
    deal = make_deal("Orphan", stage="negotiation")
    body = client.patch(f"/api/deals/{deal}", json={"stage": "won"}).json()
    assert body["notice"]["became_customer"] is None
    assert client.get(f"/api/contacts/{bystander}").json()["status"] == "lead"


def test_the_close_date_never_changes_by_itself(client, make_deal):
    deal = make_deal("Dated", stage="proposal", close_date=date(2027, 3, 1))
    for stage in ("negotiation", "won", "lost", "new"):
        body = client.patch(f"/api/deals/{deal}", json={"stage": stage}).json()
        assert body["deal"]["close_date"] == "2027-03-01"


def test_offer_close_today_only_after_a_move_to_won_or_lost_with_another_date(client, make_deal):
    future = make_deal("Future", stage="proposal", close_date=date(2027, 3, 1))
    assert (
        client.patch(f"/api/deals/{future}", json={"stage": "negotiation"}).json()["notice"]["offer_close_today"]
        is False
    )
    assert client.patch(f"/api/deals/{future}", json={"stage": "won"}).json()["notice"]["offer_close_today"] is True
    assert client.patch(f"/api/deals/{future}", json={"name": "Renamed"}).json()["notice"]["offer_close_today"] is False

    past = make_deal("Past", stage="proposal", close_date=date(2026, 10, 1))
    assert client.patch(f"/api/deals/{past}", json={"stage": "lost"}).json()["notice"]["offer_close_today"] is True

    today = make_deal("Today", stage="proposal", close_date=date(2026, 11, 26))
    notice = client.patch(f"/api/deals/{today}", json={"stage": "won"}).json()["notice"]
    assert notice["offer_close_today"] is False
    assert notice["today"] == TODAY

    # Setting the close date to today, as the message's button does.
    body = client.patch(f"/api/deals/{future}", json={"close_date": TODAY}).json()
    assert body["deal"]["close_date"] == TODAY
