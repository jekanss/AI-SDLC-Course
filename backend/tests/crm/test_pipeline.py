"""The board, its totals, and moving cards."""

from datetime import date

import pytest
import sqlalchemy as sa

from backend.core import db
from backend.crm.tables import stage_changes
from backend.tests.conftest import SAM


def _ids(board: dict, stage: str) -> list[int]:
    column = next(c for c in board["columns"] if c["stage"] == stage)
    return [card["id"] for card in column["cards"]]


def _changes() -> int:
    with db.engine().connect() as conn:
        return conn.execute(sa.select(sa.func.count()).select_from(stage_changes)).scalar_one()


@pytest.fixture
def board_deals(make_deal, make_contact, make_org):
    org = make_org("Northwind Labs")
    ana = make_contact("Ana Ruiz", organization_id=org)
    ids = {
        "p1": make_deal(
            "P1", stage="proposal", value=10_000, probability=50, position=0, contact_id=ana, organization_id=org
        ),
        "p2": make_deal("P2", stage="proposal", value=20_000, probability=50, position=1),
        "p3": make_deal("P3", stage="proposal", value=1_001, probability=50, position=2),
        "n1": make_deal("N1", stage="negotiation", value=40_000, probability=75, position=0),
        "w1": make_deal("W1", stage="won", value=99_000, probability=100, position=0),
        "l1": make_deal("L1", stage="lost", value=77_000, probability=0, position=0),
    }
    return ids


def test_six_columns_in_stage_order_with_cards_in_position_order(client, board_deals):
    board = client.get("/api/pipeline").json()
    assert [c["stage"] for c in board["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert _ids(board, "proposal") == [board_deals["p1"], board_deals["p2"], board_deals["p3"]]
    card = board["columns"][2]["cards"][0]
    assert card["organization"] == {"id": 1, "name": "Northwind Labs"}
    assert card["contact"] == {"id": 1, "name": "Ana Ruiz"}
    assert set(card) == {"id", "name", "value", "probability", "close_date", "late", "organization", "contact"}
    assert board["today"] == "2026-11-26"


def test_the_totals_leave_out_won_and_lost(client, board_deals):
    board = client.get("/api/pipeline").json()
    proposal = board["columns"][2]
    assert (proposal["count"], proposal["total_value"], proposal["expected_revenue"]) == (3, 31_001, 15_501)
    won = board["columns"][4]
    assert (won["count"], won["total_value"]) == (1, 99_000)
    assert board["totals"] == {"open_value": 71_001, "expected_revenue": 45_501, "open_deals": 4}


def test_a_move_up_and_a_move_down_within_a_column(client, board_deals):
    p1, p2, p3 = board_deals["p1"], board_deals["p2"], board_deals["p3"]
    up = client.post(f"/api/deals/{p3}/move", json={"stage": "proposal", "index": 0}).json()
    assert _ids(up["board"], "proposal") == [p3, p1, p2]
    down = client.post(f"/api/deals/{p3}/move", json={"stage": "proposal", "index": 2}).json()
    assert _ids(down["board"], "proposal") == [p1, p2, p3]
    assert _changes() == 0
    p3_card = down["board"]["columns"][2]["cards"][2]
    assert p3_card["probability"] == 50
    assert down["notice"]["became_customer"] is None
    assert down["notice"]["offer_close_today"] is False


def test_a_probability_set_by_hand_survives_a_move_within_its_column(client, board_deals):
    p2 = board_deals["p2"]
    client.patch(f"/api/deals/{p2}", json={"probability": 65})
    board = client.post(f"/api/deals/{p2}/move", json={"stage": "proposal", "index": 0}).json()["board"]
    assert board["columns"][2]["cards"][0]["probability"] == 65


def test_a_move_across_columns_renumbers_both_and_follows_the_stage_rules(client, board_deals):
    p1, p2, p3, n1 = board_deals["p1"], board_deals["p2"], board_deals["p3"], board_deals["n1"]
    client.patch(f"/api/deals/{p1}", json={"probability": 65})
    moved = client.post(f"/api/deals/{p1}/move", json={"stage": "negotiation", "index": 1}).json()
    assert _ids(moved["board"], "proposal") == [p2, p3]
    assert _ids(moved["board"], "negotiation") == [n1, p1]
    card = moved["board"]["columns"][3]["cards"][1]
    assert card["probability"] == 75  # the hand-set 65% gives way to the stage's usual figure
    assert _changes() == 1
    detail = client.get(f"/api/deals/{p1}").json()
    assert (detail["stage"], detail["position"]) == ("negotiation", 1)
    assert detail["updated_by"] == {"id": SAM.id, "name": "Sam Taylor"}


def test_an_index_beyond_the_end_puts_the_card_last(client, board_deals):
    p1, n1 = board_deals["p1"], board_deals["n1"]
    board = client.post(f"/api/deals/{p1}/move", json={"stage": "negotiation", "index": 50}).json()["board"]
    assert _ids(board, "negotiation") == [n1, p1]
    to_empty = client.post(f"/api/deals/{p1}/move", json={"stage": "new", "index": 9}).json()["board"]
    assert _ids(to_empty, "new") == [p1]


def test_the_same_place_changes_nothing(client, board_deals):
    before = client.get("/api/pipeline").json()
    after = client.post(f"/api/deals/{board_deals['p2']}/move", json={"stage": "proposal", "index": 1}).json()
    assert after["board"] == before
    assert _changes() == 0


def test_moving_to_won_returns_the_notice(client, board_deals):
    p1 = board_deals["p1"]
    moved = client.post(f"/api/deals/{p1}/move", json={"stage": "won", "index": 0}).json()
    assert moved["notice"] == {
        "became_customer": {"id": 1, "name": "Ana Ruiz"},
        "offer_close_today": False,  # its close date is today already
        "today": "2026-11-26",
    }
    assert moved["board"]["totals"]["open_deals"] == 3
    assert _ids(moved["board"], "won")[0] == p1


def test_moving_to_lost_with_another_close_date_offers_today(client, make_deal):
    deal = make_deal("Old", stage="proposal", close_date=date(2026, 10, 1))
    notice = client.post(f"/api/deals/{deal}/move", json={"stage": "lost", "index": 0}).json()["notice"]
    assert notice["offer_close_today"] is True


def test_a_bad_move_is_refused(client, board_deals):
    assert client.post("/api/deals/999/move", json={"stage": "won", "index": 0}).status_code == 404
    r = client.post(f"/api/deals/{board_deals['p1']}/move", json={"stage": "closed", "index": 0})
    assert r.json()["error"]["fields"] == {"stage": "invalid_choice"}
    r = client.post(f"/api/deals/{board_deals['p1']}/move", json={"stage": "won", "index": -1})
    assert r.json()["error"]["fields"] == {"index": "out_of_range"}
