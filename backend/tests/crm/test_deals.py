from datetime import date

import pytest
import sqlalchemy as sa

from backend.core import db
from backend.crm.tables import deals, stage_changes
from backend.tests.conftest import SAM


def _positions(stage: str) -> list[tuple[str, int]]:
    with db.engine().connect() as conn:
        return [
            (r.name, r.position)
            for r in conn.execute(
                sa.select(deals.c.name, deals.c.position).where(deals.c.stage == stage).order_by(deals.c.position)
            )
        ]


def test_create_with_every_field(client, make_org, make_contact):
    org = make_org("Northwind Labs")
    contact = make_contact("Ana Ruiz", organization_id=org)
    r = client.post(
        "/api/deals",
        json={
            "name": "Q3 Renewal",
            "organization_id": org,
            "contact_id": contact,
            "stage": "proposal",
            "value": 12_500,
            "probability": 40,
            "close_date": "2026-12-15",
        },
    )
    assert r.status_code == 201
    deal = r.json()["deal"]
    assert deal["organization"] == {"id": org, "name": "Northwind Labs"}
    assert deal["contact"] == {"id": contact, "name": "Ana Ruiz"}
    assert deal["stage"] == "proposal"
    assert deal["probability"] == 40
    assert deal["expected_revenue"] == 5_000
    assert deal["close_date"] == "2026-12-15"
    assert deal["late"] is False
    assert deal["created_by"] == deal["updated_by"] == {"id": SAM.id, "name": "Sam Taylor"}
    assert r.json()["notice"] == {"became_customer": None, "offer_close_today": False, "today": "2026-11-26"}


def test_create_with_only_the_required_fields(client):
    deal = client.post("/api/deals", json={"name": "Q3", "value": 0, "close_date": "2026-11-26"}).json()["deal"]
    assert deal["stage"] == "new"
    assert deal["probability"] == 10
    assert deal["organization"] is None and deal["contact"] is None


@pytest.mark.parametrize(
    ("change", "field", "code"),
    [
        ({"name": None}, "name", "required"),
        ({"close_date": None}, "close_date", "required"),
        ({"value": -1}, "value", "out_of_range"),
        ({"value": 1_000_000_001}, "value", "out_of_range"),
        ({"probability": 101}, "probability", "out_of_range"),
        ({"probability": -5}, "probability", "out_of_range"),
        ({"stage": "closed"}, "stage", "invalid_choice"),
        ({"contact_id": 999}, "contact_id", "not_found"),
        ({"organization_id": 999}, "organization_id", "not_found"),
        ({"close_date": "2026-02-30"}, "close_date", "invalid"),
    ],
)
def test_each_fields_error(client, change, field, code):
    body = {"name": "Q3", "value": 100, "close_date": "2026-12-01", **change}
    body = {k: v for k, v in body.items() if not (v is None and k in ("name", "close_date"))}
    r = client.post("/api/deals", json=body)
    assert r.status_code == 422
    assert r.json()["error"]["fields"][field] == code


def test_a_late_deal_and_its_detail(client, make_deal, make_activity):
    deal = make_deal("Old", stage="proposal", close_date=date(2026, 11, 25))
    make_activity(deal_id=deal)
    body = client.get(f"/api/deals/{deal}").json()
    assert body["late"] is True
    assert body["counts"] == {"activities": 1}
    assert body["today"] == "2026-11-26"


def test_update_saves_the_changes_and_updated_at(client):
    created = client.post("/api/deals", json={"name": "Q3", "value": 100, "close_date": "2026-12-01"}).json()["deal"]
    r = client.patch(f"/api/deals/{created['id']}", json={"value": 2_000, "close_date": "2027-01-15"})
    assert r.status_code == 200
    body = client.get(f"/api/deals/{created['id']}").json()
    assert body["value"] == 2_000 and body["close_date"] == "2027-01-15"
    assert body["updated_at"] > created["updated_at"]


def test_delete_removes_its_activities_and_stage_changes_and_renumbers_its_column(client, make_deal, make_activity):
    first = make_deal("First", stage="proposal")
    second = make_deal("Second", stage="proposal")
    make_deal("Third", stage="proposal")
    client.patch(f"/api/deals/{second}", json={"stage": "negotiation"})
    client.patch(f"/api/deals/{second}", json={"stage": "proposal"})
    make_activity(deal_id=second)
    assert _positions("proposal") == [("Second", 0), ("First", 1), ("Third", 2)]
    assert client.delete(f"/api/deals/{second}").status_code == 204
    assert _positions("proposal") == [("First", 0), ("Third", 1)]
    with db.engine().connect() as conn:
        assert conn.execute(sa.select(sa.func.count()).select_from(stage_changes)).scalar_one() == 0
    assert client.get(f"/api/deals/{second}").status_code == 404
    assert first


def test_a_new_deal_goes_to_the_top_of_its_column(client, make_deal):
    make_deal("Older", stage="qualified")
    make_deal("Oldest", stage="qualified", position=1)
    client.post("/api/deals", json={"name": "Newest", "stage": "qualified", "value": 1, "close_date": "2026-12-01"})
    assert _positions("qualified") == [("Newest", 0), ("Older", 1), ("Oldest", 2)]


def test_options(client, make_deal):
    for i in range(22):
        make_deal(f"Deal {i:02d}")
    assert len(client.get("/api/deals/options").json()) == 20
    assert [d["name"] for d in client.get("/api/deals/options", params={"q": "deal 07"}).json()] == ["Deal 07"]


def test_an_unknown_id_is_a_404(client):
    assert client.get("/api/deals/999").status_code == 404
    assert client.patch("/api/deals/999", json={"name": "x"}).status_code == 404
    assert client.delete("/api/deals/999").status_code == 404
