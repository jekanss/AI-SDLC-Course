"""Search ignores case and accents, covers every searched column, and never goes stale."""

import pytest
import sqlalchemy as sa

from backend.core import db
from backend.crm.tables import contacts, deals, organizations


def _names(client, kind: str, q: str) -> list[str]:
    body = client.get(f"/api/{kind}", params={"q": q}).json()
    return [item["name"] for item in body["items"]]


def test_case_and_accents_are_ignored(client, make_contact, make_org):
    make_contact("Álvaro Peña")
    make_org("Acme")
    assert _names(client, "contacts", "alvaro") == ["Álvaro Peña"]
    assert _names(client, "contacts", "ALVARO PENA") == ["Álvaro Peña"]
    assert _names(client, "contacts", "Peña") == ["Álvaro Peña"]
    assert _names(client, "organizations", "ACME") == ["Acme"]


def test_matches_beyond_the_first_page(client, make_contact):
    for i in range(40):
        make_contact(f"Person {i:02d}")
    make_contact("Zoe Needle")
    assert client.get("/api/contacts").json()["total"] == 41
    assert _names(client, "contacts", "needle") == ["Zoe Needle"]


@pytest.mark.parametrize(
    ("kind", "fields", "query"),
    [
        ("organizations", {"website": "https://acme-widgets.example"}, "widgets.example"),
        ("organizations", {"industry": "Biotechnology"}, "biotech"),
        ("contacts", {"email": "zed@unusual.example"}, "unusual"),
        ("contacts", {"phone": "+1 555 0199"}, "555 0199"),
        ("contacts", {"job_title": "Head of Procurement"}, "procurement"),
    ],
)
def test_every_searched_column(client, make_org, make_contact, kind, fields, query):
    for i in range(30):
        (make_org if kind == "organizations" else make_contact)(f"Filler {i:02d}")
    (make_org if kind == "organizations" else make_contact)("The one", **fields)
    assert _names(client, kind, query) == ["The one"]


def test_linked_names_are_searched(client, make_org, make_contact, make_deal):
    org = make_org("Northwind Labs")
    contact = make_contact("Ana Ruiz", organization_id=org)
    make_deal("Q3 Renewal", organization_id=org, contact_id=contact)
    make_deal("Unrelated")
    assert _names(client, "contacts", "northwind") == ["Ana Ruiz"]
    assert _names(client, "deals", "northwind") == ["Q3 Renewal"]
    assert _names(client, "deals", "ruiz") == ["Q3 Renewal"]


def test_percent_and_underscore_are_searched_as_text(client, make_deal):
    make_deal("Discount 50% off")
    make_deal("Discount 500 off")
    make_deal("snake_case deal")
    make_deal("snakeXcase deal")
    assert _names(client, "deals", "50%") == ["Discount 50% off"]
    assert _names(client, "deals", "snake_case") == ["snake_case deal"]


@pytest.fixture
def linked(make_org, make_contact, make_deal):
    org = make_org("Oldname Labs")
    contact = make_contact("Ana Oldsurname", organization_id=org)
    deal = make_deal("Q3 Renewal", organization_id=org, contact_id=contact)
    return org, contact, deal


def test_renaming_an_organization_refreshes_its_contacts_and_deals(client, linked):
    org, _, _ = linked
    client.patch(f"/api/organizations/{org}", json={"name": "Newname Labs"})
    assert _names(client, "contacts", "newname") == ["Ana Oldsurname"]
    assert _names(client, "deals", "newname") == ["Q3 Renewal"]
    assert _names(client, "contacts", "oldname") == []
    assert _names(client, "deals", "oldname") == []


def test_the_folded_name_follows_each_save(client, linked):
    org, contact, deal = linked
    client.patch(f"/api/organizations/{org}", json={"name": "Ñandú Labs"})
    client.patch(f"/api/contacts/{contact}", json={"name": "Álvaro PEÑA"})
    client.patch(f"/api/deals/{deal}", json={"name": "Q4 Renewal"})
    created = client.post("/api/organizations", json={"name": "Éclair Co"}).json()["id"]
    with db.engine().connect() as conn:
        folded = {
            table.name: dict(conn.execute(sa.select(table.c.id, table.c.name_search)).all())
            for table in (organizations, contacts, deals)
        }
    assert folded["organizations"] == {org: "nandu labs", created: "eclair co"}
    assert folded["contacts"] == {contact: "alvaro pena"}
    assert folded["deals"] == {deal: "q4 renewal"}


def test_renaming_a_contact_refreshes_its_deals(client, linked):
    _, contact, _ = linked
    client.patch(f"/api/contacts/{contact}", json={"name": "Ana Newsurname"})
    assert _names(client, "deals", "newsurname") == ["Q3 Renewal"]
    assert _names(client, "deals", "oldsurname") == []


def test_deleting_an_organization_refreshes_its_former_contacts_and_deals(client, linked):
    org, _, _ = linked
    client.delete(f"/api/organizations/{org}")
    assert _names(client, "contacts", "oldname") == []
    assert _names(client, "deals", "oldname") == []
    assert _names(client, "deals", "q3") == ["Q3 Renewal"]


def test_deleting_a_contact_refreshes_its_former_deals(client, linked):
    _, contact, _ = linked
    client.delete(f"/api/contacts/{contact}")
    assert _names(client, "deals", "oldsurname") == []
    assert _names(client, "deals", "oldname labs") == ["Q3 Renewal"]


def test_changing_a_deals_links_refreshes_it(client, linked, make_contact):
    _, _, deal = linked
    other = make_contact("Ben Okafor")
    client.patch(f"/api/deals/{deal}", json={"contact_id": other, "organization_id": None})
    assert _names(client, "deals", "okafor") == ["Q3 Renewal"]
    assert _names(client, "deals", "oldsurname") == []
    assert _names(client, "deals", "oldname") == []
