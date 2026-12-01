"""Who added and who last changed each record (decision 19, data-and-api.md).

The server sets ``created_by`` and ``updated_by`` from the signed-in person,
never from the request, and reads answer each as ``{ id, name }``.
"""

import pytest
import sqlalchemy as sa

from backend.core import db
from backend.core.users import SAMPLE_DATA_USER
from backend.crm.tables import activities, contacts, deals, organizations
from backend.tests.conftest import ANA, SAM, TODAY

SAM_REF = {"id": SAM.id, "name": "Sam Taylor"}
ANA_REF = {"id": ANA.id, "name": "Ana Ruiz"}
SAMPLE_REF = {"id": SAMPLE_DATA_USER.id, "name": "Sample data"}


def _authors(table: sa.Table, row_id: int) -> tuple[str, str]:
    with db.engine().connect() as conn:
        row = conn.execute(sa.select(table.c.created_by, table.c.updated_by).where(table.c.id == row_id)).one()
    return row.created_by, row.updated_by


def _create_each(client, make_contact) -> dict[str, tuple[sa.Table, dict]]:
    """Creates one of each kind through the API, and returns its table and answer."""
    org = client.post("/api/organizations", json={"name": "Acme Labs"}).json()
    contact = client.post("/api/contacts", json={"name": "Ben Ortiz"}).json()
    deal = client.post("/api/deals", json={"name": "Q3 Renewal", "value": 5, "close_date": str(TODAY)}).json()["deal"]
    activity = client.post("/api/activities", json={"contact_id": make_contact(), "description": "Called."}).json()
    return {
        "organizations": (organizations, org),
        "contacts": (contacts, contact),
        "deals": (deals, deal),
        "activities": (activities, activity),
    }


def test_creating_each_kind_sets_both_to_the_signed_in_person(client, make_contact):
    for kind, (table, body) in _create_each(client, make_contact).items():
        assert body["created_by"] == SAM_REF, kind
        assert body["updated_by"] == SAM_REF, kind
        assert _authors(table, body["id"]) == (SAM.id, SAM.id), kind


EDITS = {
    "organizations": {"notes": "Changed by Ana."},
    "contacts": {"phone": "555-0101"},
    "deals": {"value": 7},
    "activities": {"description": "Changed by Ana."},
}


def test_a_second_persons_edit_changes_only_updated_by(client, client_as, make_contact):
    created = _create_each(client, make_contact)
    as_ana = client_as(ANA)
    for kind, (table, body) in created.items():
        response = as_ana.patch(f"/api/{kind}/{body['id']}", json=EDITS[kind])
        assert response.status_code == 200, (kind, response.text)
        saved = response.json()["deal"] if kind == "deals" else response.json()
        assert saved["created_by"] == SAM_REF, kind
        assert saved["updated_by"] == ANA_REF, kind
        assert _authors(table, body["id"]) == (SAM.id, ANA.id), kind


def test_authors_in_the_request_body_are_ignored(client, make_contact):
    sneaky = {"created_by": ANA.id, "updated_by": SAMPLE_DATA_USER.id}
    org = client.post("/api/organizations", json={"name": "Acme Labs", **sneaky})
    assert org.status_code == 201, org.text
    assert org.json()["created_by"] == SAM_REF and org.json()["updated_by"] == SAM_REF

    contact = client.post("/api/contacts", json={"name": "Ben Ortiz", **sneaky}).json()
    deal = client.post("/api/deals", json={"name": "Q3", "value": 5, "close_date": str(TODAY), **sneaky}).json()
    activity = client.post("/api/activities", json={"contact_id": contact["id"], "description": "Hi", **sneaky}).json()
    for body in (contact, deal["deal"], activity):
        assert (body["created_by"], body["updated_by"]) == (SAM_REF, SAM_REF)

    patched = client.patch(f"/api/organizations/{org.json()['id']}", json={"name": "Acme", **sneaky})
    assert patched.status_code == 200, patched.text
    assert _authors(organizations, org.json()["id"]) == (SAM.id, SAM.id)


@pytest.mark.parametrize("how", ["form", "pipeline"])
def test_a_won_deals_contact_takes_the_mover_as_updated_by(client_as, make_contact, make_deal, how):
    contact = make_contact("Ana Ruiz", status="qualified")
    deal = make_deal("Big one", stage="negotiation", contact_id=contact)
    as_ana = client_as(ANA)
    if how == "form":
        as_ana.patch(f"/api/deals/{deal}", json={"stage": "won"})
    else:
        as_ana.post(f"/api/deals/{deal}/move", json={"stage": "won", "index": 0})
    assert _authors(contacts, contact) == (SAMPLE_DATA_USER.id, ANA.id)
    assert _authors(deals, deal) == (SAMPLE_DATA_USER.id, ANA.id)


def test_a_move_gives_the_renumbered_cards_the_mover(client_as, make_deal):
    first = make_deal("First", stage="proposal", position=0)
    second = make_deal("Second", stage="proposal", position=1)
    third = make_deal("Third", stage="proposal", position=2)
    other = make_deal("Other", stage="negotiation", position=0)
    # Third goes to the top: First and Second move down one place, Other stays.
    client_as(ANA).post(f"/api/deals/{third}/move", json={"stage": "proposal", "index": 0})
    for moved in (first, second, third):
        assert _authors(deals, moved) == (SAMPLE_DATA_USER.id, ANA.id), moved
    assert _authors(deals, other) == (SAMPLE_DATA_USER.id, SAMPLE_DATA_USER.id)


def test_a_move_to_another_column_renumbers_both_with_the_mover(client_as, make_deal):
    leaving = make_deal("Leaving", stage="proposal", position=0)
    stays = make_deal("Stays", stage="proposal", position=1)
    below = make_deal("Below", stage="negotiation", position=0)
    client_as(ANA).post(f"/api/deals/{leaving}/move", json={"stage": "negotiation", "index": 0})
    for changed in (leaving, stays, below):
        assert _authors(deals, changed) == (SAMPLE_DATA_USER.id, ANA.id), changed


def test_record_pages_answer_the_names(client, client_as, make_org, make_contact, make_deal):
    org = make_org()
    contact = make_contact()
    deal = make_deal()
    for kind, row_id in (("organizations", org), ("contacts", contact), ("deals", deal)):
        body = client.get(f"/api/{kind}/{row_id}").json()
        assert (body["created_by"], body["updated_by"]) == (SAMPLE_REF, SAMPLE_REF), kind
    client_as(ANA).patch(f"/api/contacts/{contact}", json={"phone": "555-0101"})
    body = client.get(f"/api/contacts/{contact}").json()
    assert (body["created_by"], body["updated_by"]) == (SAMPLE_REF, ANA_REF)


def test_timelines_and_recent_activity_answer_who_added_each_activity(
    client, client_as, make_contact, make_deal, make_activity, make_stage_change
):
    contact = make_contact()
    deal = make_deal(stage="proposal", contact_id=contact)
    make_activity("From the seed", contact_id=contact)
    client_as(ANA).post("/api/activities", json={"deal_id": deal, "description": "From Ana"})
    make_stage_change(deal, "new", "proposal")

    for path in (f"/api/contacts/{contact}/timeline", f"/api/deals/{deal}/timeline", "/api/dashboard"):
        body = client.get(path).json()
        entries = body.get("entries", body.get("recent"))
        by_description = {e["description"]: e["created_by"] for e in entries if e["kind"] == "activity"}
        if path != f"/api/deals/{deal}/timeline":
            assert by_description["From the seed"] == SAMPLE_REF, path
        assert by_description["From Ana"] == ANA_REF, path
        # A stage change doesn't say who moved the deal.
        assert all("created_by" not in e for e in entries if e["kind"] == "stage_change"), path


def test_a_name_changed_in_the_token_shows_on_the_records(client, client_as, make_contact):
    contact = make_contact()
    client_as(ANA).patch(f"/api/contacts/{contact}", json={"phone": "555-0101"})
    renamed = ANA.model_copy(update={"name": "Ana Ruiz Gómez"})
    client_as(renamed).get("/api/counts")
    assert client.get(f"/api/contacts/{contact}").json()["updated_by"] == {"id": ANA.id, "name": "Ana Ruiz Gómez"}
