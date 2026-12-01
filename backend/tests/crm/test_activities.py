import pytest

from backend.tests.conftest import SAM


def test_create_on_a_contact_and_on_a_deal(client, make_contact, make_deal):
    contact = make_contact("Ana Ruiz")
    deal = make_deal("Q3 Renewal")
    on_contact = client.post(
        "/api/activities", json={"type": "call", "contact_id": contact, "description": "Called Ana."}
    )
    assert on_contact.status_code == 201
    assert on_contact.json()["contact"] == {"id": contact, "name": "Ana Ruiz"}
    assert on_contact.json()["deal"] is None
    assert on_contact.json()["created_by"] == on_contact.json()["updated_by"] == {"id": SAM.id, "name": "Sam Taylor"}
    on_deal = client.post(
        "/api/activities",
        json={
            "type": "email",
            "deal_id": deal,
            "description": "Sent the quote.",
            "occurred_on": "2026-11-20",
            "follow_up_date": "2026-11-30",
        },
    ).json()
    assert on_deal["deal"] == {"id": deal, "name": "Q3 Renewal"}
    assert on_deal["occurred_on"] == "2026-11-20"
    assert on_deal["follow_up_date"] == "2026-11-30"
    assert on_deal["done"] is False


def test_the_date_defaults_to_today_and_the_type_to_note(client, make_contact):
    body = client.post("/api/activities", json={"contact_id": make_contact(), "description": "Hello"}).json()
    assert body["occurred_on"] == "2026-11-26"
    assert body["type"] == "note"


def test_both_targets_or_neither_is_a_field_error(client, make_contact, make_deal):
    contact, deal = make_contact(), make_deal()
    both = client.post("/api/activities", json={"contact_id": contact, "deal_id": deal, "description": "x"})
    neither = client.post("/api/activities", json={"description": "x"})
    for r in (both, neither):
        assert r.status_code == 422
        assert set(r.json()["error"]["fields"]) == {"contact_id", "deal_id"}
    missing = client.post("/api/activities", json={"deal_id": 999, "description": "x"})
    assert missing.json()["error"]["fields"] == {"deal_id": "not_found"}


@pytest.mark.parametrize(
    ("description", "code"),
    [(None, "required"), ("   ", "required"), ("x" * 5001, "too_long")],
)
def test_the_description_is_required_and_at_most_5000_characters(client, make_contact, description, code):
    body = {"contact_id": make_contact(), "type": "call"}
    if description is not None:
        body["description"] = description
    r = client.post("/api/activities", json=body)
    assert r.status_code == 422
    assert r.json()["error"]["fields"] == {"description": code}
    ok = client.post("/api/activities", json={**body, "description": "y" * 5000})
    assert ok.status_code == 201


def test_update_mark_done_and_delete(client, make_contact):
    created = client.post(
        "/api/activities",
        json={"contact_id": make_contact(), "description": "Call back", "follow_up_date": "2026-11-28"},
    ).json()
    updated = client.patch(
        f"/api/activities/{created['id']}", json={"description": "Call back on Friday", "type": "call"}
    ).json()
    assert updated["description"] == "Call back on Friday" and updated["type"] == "call"
    assert updated["updated_at"] > created["updated_at"]
    done = client.patch(f"/api/activities/{created['id']}", json={"done": True}).json()
    assert done["done"] is True
    assert client.delete(f"/api/activities/{created['id']}").status_code == 204
    assert client.delete(f"/api/activities/{created['id']}").status_code == 404
    assert client.patch("/api/activities/999", json={"done": True}).status_code == 404


def test_clearing_the_follow_up_date_clears_done(client, make_contact):
    created = client.post(
        "/api/activities",
        json={
            "contact_id": make_contact(),
            "description": "x",
            "follow_up_date": "2026-11-20",
            "done": True,
        },
    ).json()
    assert created["done"] is True
    cleared = client.patch(f"/api/activities/{created['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None and cleared["done"] is False


def test_done_without_a_follow_up_date_is_not_kept(client, make_contact):
    body = client.post("/api/activities", json={"contact_id": make_contact(), "description": "x", "done": True}).json()
    assert body["done"] is False

    # Nor when it's edited, whether or not the follow-up date is sent with it.
    path = f"/api/activities/{body['id']}"
    assert client.patch(path, json={"done": True}).json()["done"] is False
    assert client.patch(path, json={"done": True, "follow_up_date": None}).json()["done"] is False
    # With a follow-up date, done is kept.
    assert client.patch(path, json={"done": True, "follow_up_date": "2026-11-30"}).json()["done"] is True
    assert client.patch(path, json={"done": False}).json()["done"] is False
    assert client.patch(path, json={"done": True}).json()["done"] is True


def test_the_target_cannot_be_changed(client, make_contact, make_deal):
    created = client.post("/api/activities", json={"contact_id": make_contact(), "description": "x"}).json()
    r = client.patch(f"/api/activities/{created['id']}", json={"deal_id": make_deal()})
    assert r.status_code == 422
    assert r.json()["error"]["fields"] == {"deal_id": "unknown_field"}
