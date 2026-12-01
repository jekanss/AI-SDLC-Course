import pytest

from backend.tests.conftest import SAM


def test_create_with_every_field(client):
    r = client.post(
        "/api/organizations",
        json={
            "name": "  Acme Labs ",
            "website": "https://acme.example",
            "industry": "Technology",
            "notes": "Met at the fair.",
        },
    )
    assert r.status_code == 201
    body = r.json()
    assert body["name"] == "Acme Labs"
    assert body["website"] == "https://acme.example"
    assert body["industry"] == "Technology"
    assert body["notes"] == "Met at the fair."
    assert body["contacts"] == [] and body["deals"] == []
    assert body["counts"] == {"contacts": 0, "deals": 0}
    assert body["created_at"] == body["updated_at"]
    assert body["created_by"] == body["updated_by"] == {"id": SAM.id, "name": "Sam Taylor"}


def test_create_with_only_the_required_fields(client):
    r = client.post("/api/organizations", json={"name": "Acme Labs", "website": "", "notes": "  "})
    assert r.status_code == 201
    assert r.json()["website"] is None and r.json()["notes"] is None


@pytest.mark.parametrize(
    ("body", "field", "code"),
    [
        ({}, "name", "required"),
        ({"name": "   "}, "name", "required"),
        ({"name": None}, "name", "required"),
        ({"name": "x" * 201}, "name", "too_long"),
        ({"name": "Acme", "notes": "x" * 5001}, "notes", "too_long"),
    ],
)
def test_each_fields_error(client, body, field, code):
    r = client.post("/api/organizations", json=body)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "validation"
    assert r.json()["error"]["fields"][field] == code


def test_names_of_200_characters_and_notes_of_5000_are_fine(client):
    r = client.post("/api/organizations", json={"name": "x" * 200, "notes": "y" * 5000})
    assert r.status_code == 201


def test_the_detail_has_the_linked_records_and_the_delete_counts(client, make_org, make_contact, make_deal):
    org = make_org("Northwind Labs")
    make_contact("Ana Ruiz", organization_id=org, job_title="CFO", status="customer")
    make_contact("Ben Okafor", organization_id=org)
    make_deal("Q3 Renewal", organization_id=org, stage="proposal")
    make_contact("Someone Else")
    body = client.get(f"/api/organizations/{org}").json()
    assert [c["name"] for c in body["contacts"]] == ["Ana Ruiz", "Ben Okafor"]
    assert body["contacts"][0] == {"id": 1, "name": "Ana Ruiz", "job_title": "CFO", "status": "customer"}
    assert [d["name"] for d in body["deals"]] == ["Q3 Renewal"]
    assert body["created_by"] == body["updated_by"] == {"id": "sample-data", "name": "Sample data"}
    assert set(body["deals"][0]) == {"id", "name", "stage", "value", "close_date", "late"}
    assert body["counts"] == {"contacts": 2, "deals": 1}


def test_update_saves_the_changes_and_updated_at(client, fake_clock):
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    r = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail", "name": "Acme Co"})
    assert r.status_code == 200
    body = client.get(f"/api/organizations/{org['id']}").json()
    assert body["name"] == "Acme Co" and body["industry"] == "Retail"
    assert body["updated_at"] > org["updated_at"]
    assert body["created_at"] == org["created_at"]


def test_update_can_clear_optional_fields_but_not_the_name(client):
    org = client.post("/api/organizations", json={"name": "Acme", "industry": "Retail"}).json()
    assert client.patch(f"/api/organizations/{org['id']}", json={"industry": None}).json()["industry"] is None
    r = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert r.status_code == 422 and r.json()["error"]["fields"] == {"name": "required"}


def test_delete_keeps_its_contacts_and_deals_with_no_organization(client, make_org, make_contact, make_deal):
    org = make_org()
    contact = make_contact(organization_id=org)
    deal = make_deal(organization_id=org)
    assert client.delete(f"/api/organizations/{org}").status_code == 204
    assert client.get(f"/api/organizations/{org}").status_code == 404
    assert client.get(f"/api/contacts/{contact}").json()["organization"] is None
    assert client.get(f"/api/deals/{deal}").json()["organization"] is None


def test_options_are_at_most_20_and_filtered_by_q(client, make_org):
    for i in range(25):
        make_org(f"Company {i:02d}")
    make_org("Álvaro Holdings")
    everything = client.get("/api/organizations/options").json()
    assert len(everything) == 20
    assert set(everything[0]) == {"id", "name"}
    found = client.get("/api/organizations/options", params={"q": "alvaro"}).json()
    assert [o["name"] for o in found] == ["Álvaro Holdings"]


def test_an_unknown_id_is_a_404(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "x"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
    assert client.get("/api/organizations/999").json() == {"error": {"code": "not_found", "fields": {}}}


def test_industries_are_listed_without_repeats(client, make_org):
    make_org("A", industry="Retail")
    make_org("B", industry="Healthcare")
    make_org("C", industry="Retail")
    make_org("D", industry="retail")
    make_org("E")
    assert client.get("/api/organizations/industries").json() == ["Healthcare", "Retail"]


@pytest.mark.parametrize(
    "website",
    [
        "javascript://%0aalert(1)",
        "javascript:alert(1)",
        "file:///C:/secret.txt",
        "data:text/html,hi",
        "acme.com",
        "https://",
        "https://acme .com",
    ],
)
def test_a_website_must_be_an_http_or_https_address(client, website):
    r = client.post("/api/organizations", json={"name": "Acme Labs", "website": website})
    assert r.status_code == 422
    assert r.json()["error"]["fields"] == {"website": "invalid_url"}

    org_id = client.post("/api/organizations", json={"name": "Acme Labs"}).json()["id"]
    r = client.patch(f"/api/organizations/{org_id}", json={"website": website})
    assert r.json()["error"]["fields"] == {"website": "invalid_url"}


@pytest.mark.parametrize("website", ["https://acme.example", "http://acme.example/about?x=1", "HTTPS://ACME.EXAMPLE"])
def test_http_and_https_websites_are_kept(client, website):
    r = client.post("/api/organizations", json={"name": "Acme Labs", "website": website})
    assert r.status_code == 201
    assert r.json()["website"] == website


def test_options_match_the_name_only(client, make_org, make_contact, make_deal):
    """Typing "tech" in a picker lists names that hold it, not records whose industry,
    email or organization does."""
    make_org("Northwind Labs", industry="Technology", website="https://tech.example")
    tech = make_org("Techtonic Ltd")
    assert [o["name"] for o in client.get("/api/organizations/options", params={"q": "tech"}).json()] == [
        "Techtonic Ltd"
    ]
    make_contact("Ana Ruiz", email="ana@tech.example", organization_id=tech)
    make_contact("Teché Ortiz")
    assert [c["name"] for c in client.get("/api/contacts/options", params={"q": "TECHE"}).json()] == ["Teché Ortiz"]
    assert client.get("/api/contacts/options", params={"q": "tech"}).json()[0]["name"] == "Teché Ortiz"
    assert len(client.get("/api/contacts/options", params={"q": "tech"}).json()) == 1
    make_deal("Renewal", organization_id=tech)
    make_deal("Tech refresh")
    assert [d["name"] for d in client.get("/api/deals/options", params={"q": "tech"}).json()] == ["Tech refresh"]


def test_options_stop_at_20_when_more_names_match(client, make_org):
    for i in range(30):
        make_org(f"Acme {i:02d}")
    found = client.get("/api/organizations/options", params={"q": "acme"}).json()
    assert [o["name"] for o in found] == [f"Acme {i:02d}" for i in range(20)]
