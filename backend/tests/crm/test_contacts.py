import pytest

from backend.tests.conftest import SAM


def test_create_with_every_field(client, make_org):
    org = make_org("Northwind Labs")
    r = client.post(
        "/api/contacts",
        json={
            "name": "Ana Ruiz",
            "email": "ana@northwind.example",
            "phone": "+1 555 0100",
            "job_title": "CFO",
            "organization_id": org,
            "status": "qualified",
        },
    )
    assert r.status_code == 201
    body = r.json()
    assert body["organization"] == {"id": org, "name": "Northwind Labs"}
    assert body["status"] == "qualified"
    assert body["email"] == "ana@northwind.example"
    assert body["counts"] == {"activities": 0, "deals": 0}
    assert body["created_by"] == body["updated_by"] == {"id": SAM.id, "name": "Sam Taylor"}


def test_create_with_only_the_required_fields(client):
    body = client.post("/api/contacts", json={"name": "Ana Ruiz"}).json()
    assert body["status"] == "lead"
    assert body["organization"] is None and body["email"] is None


@pytest.mark.parametrize(
    ("body", "field", "code"),
    [
        ({}, "name", "required"),
        ({"name": "x" * 201}, "name", "too_long"),
        ({"name": "Ana", "email": "not-an-email"}, "email", "invalid_email"),
        ({"name": "Ana", "email": "ana@"}, "email", "invalid_email"),
        ({"name": "Ana", "status": "vip"}, "status", "invalid_choice"),
        ({"name": "Ana", "organization_id": 999}, "organization_id", "not_found"),
    ],
)
def test_each_fields_error(client, body, field, code):
    r = client.post("/api/contacts", json=body)
    assert r.status_code == 422
    assert r.json()["error"]["fields"][field] == code


def test_the_detail_has_its_organization_deals_and_counts(client, make_org, make_contact, make_deal, make_activity):
    org = make_org("Northwind Labs")
    contact = make_contact("Ana Ruiz", organization_id=org)
    make_deal("Q3 Renewal", contact_id=contact)
    make_deal("Support Plan", contact_id=contact)
    deal_activity_target = make_deal("Other", contact_id=None)
    for _ in range(3):
        make_activity(contact_id=contact)
    make_activity(deal_id=deal_activity_target)
    body = client.get(f"/api/contacts/{contact}").json()
    assert body["organization"] == {"id": org, "name": "Northwind Labs"}
    assert [d["name"] for d in body["deals"]] == ["Q3 Renewal", "Support Plan"]
    assert body["counts"] == {"activities": 3, "deals": 2}


def test_update_saves_the_changes_and_updated_at(client):
    contact = client.post("/api/contacts", json={"name": "Ana"}).json()
    client.patch(f"/api/contacts/{contact['id']}", json={"status": "customer", "email": "a@b.co"})
    body = client.get(f"/api/contacts/{contact['id']}").json()
    assert body["status"] == "customer" and body["email"] == "a@b.co"
    assert body["updated_at"] > contact["updated_at"]


def test_delete_deletes_its_activities_and_keeps_its_deals(client, make_contact, make_deal, make_activity):
    contact = make_contact()
    deal = make_deal(contact_id=contact)
    make_activity(contact_id=contact)
    kept = make_activity(deal_id=deal)
    assert client.delete(f"/api/contacts/{contact}").status_code == 204
    assert client.get(f"/api/contacts/{contact}").status_code == 404
    body = client.get(f"/api/deals/{deal}").json()
    assert body["contact"] is None
    assert body["counts"]["activities"] == 1
    assert kept


def test_options_include_the_organization(client, make_org, make_contact):
    org = make_org("Northwind Labs")
    make_contact("Ana Ruiz", organization_id=org)
    make_contact("Ben Okafor")
    for i in range(25):
        make_contact(f"Person {i:02d}")
    assert len(client.get("/api/contacts/options").json()) == 20
    found = client.get("/api/contacts/options", params={"q": "ana"}).json()
    assert found == [{"id": 1, "name": "Ana Ruiz", "organization": {"id": org, "name": "Northwind Labs"}}]
    ben = client.get("/api/contacts/options", params={"q": "okafor"}).json()
    assert ben[0]["organization"] is None


def test_an_unknown_id_is_a_404(client):
    assert client.get("/api/contacts/999").status_code == 404
    assert client.patch("/api/contacts/999", json={"name": "x"}).status_code == 404
    assert client.delete("/api/contacts/999").status_code == 404
