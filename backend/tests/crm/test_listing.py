"""Paging, sorting and the status filter, through the three lists."""

from datetime import date, timedelta

import pytest


@pytest.fixture
def sixty_orgs(make_org):
    industries = ["Retail", "Finance", None, "healthcare", "Logistics"]
    for i in range(60):
        make_org(f"Org {i:02d}", industry=industries[i % len(industries)])


def test_pages_of_25_with_the_right_total(client, sixty_orgs):
    first = client.get("/api/organizations").json()
    assert (first["total"], first["page"], first["page_size"]) == (60, 1, 25)
    assert len(first["items"]) == 25
    third = client.get("/api/organizations", params={"page": 3}).json()
    assert len(third["items"]) == 10


def test_a_page_past_the_last_returns_the_last_page(client, sixty_orgs):
    body = client.get("/api/organizations", params={"page": 99}).json()
    assert body["page"] == 3 and len(body["items"]) == 10
    assert client.get("/api/organizations", params={"page": 0}).json()["page"] == 1
    empty = client.get("/api/organizations", params={"q": "nothing like this", "page": 4}).json()
    assert (empty["page"], empty["total"], empty["items"]) == (1, 0, [])


@pytest.mark.parametrize(
    ("path", "key"),
    [("/api/organizations", "stage"), ("/api/contacts", "value"), ("/api/deals", "email")],
)
def test_a_sort_key_from_another_table_is_refused(client, path, key):
    r = client.get(path, params={"sort": key})
    assert r.status_code == 422
    assert r.json()["error"]["fields"] == {"sort": "invalid_choice"}


def test_the_default_order(client, make_org, make_deal):
    make_org("beta")
    make_org("Alpha")
    assert [o["name"] for o in client.get("/api/organizations").json()["items"]] == ["Alpha", "beta"]
    make_deal("Later", close_date=date(2026, 12, 20))
    make_deal("Sooner", close_date=date(2026, 12, 1))
    assert [d["name"] for d in client.get("/api/deals").json()["items"]] == ["Sooner", "Later"]


def test_stage_sorts_in_stage_order_and_text_ignores_case(client, make_deal):
    for name, stage in [("a", "won"), ("B", "new"), ("c", "negotiation"), ("D", "lost"), ("e", "qualified")]:
        make_deal(name, stage=stage)
    by_stage = client.get("/api/deals", params={"sort": "stage"}).json()["items"]
    assert [d["stage"] for d in by_stage] == ["new", "qualified", "negotiation", "won", "lost"]
    by_name = client.get("/api/deals", params={"sort": "name", "dir": "desc"}).json()["items"]
    assert [d["name"] for d in by_name] == ["e", "D", "c", "B", "a"]


def test_empty_values_come_last_in_both_directions(client, make_contact):
    make_contact("Has none")
    make_contact("Zed", job_title="Buyer")
    make_contact("Amy", job_title="Analyst")
    make_contact("Blank", job_title="")
    for direction, expected in [("asc", ["Analyst", "Buyer"]), ("desc", ["Buyer", "Analyst"])]:
        items = client.get("/api/contacts", params={"sort": "job_title", "dir": direction}).json()["items"]
        assert [c["job_title"] for c in items[:2]] == expected
        assert {c["name"] for c in items[2:]} == {"Has none", "Blank"}


def test_ties_are_broken_by_id_so_pages_never_overlap(client, sixty_orgs):
    for direction in ("asc", "desc"):
        seen = []
        for page in (1, 2, 3):
            body = client.get(
                "/api/organizations", params={"sort": "industry", "dir": direction, "page": page}
            ).json()
            seen += [o["id"] for o in body["items"]]
        assert sorted(seen) == list(range(1, 61))


def test_sorting_by_counts_and_by_linked_names(client, make_org, make_contact, make_deal):
    small = make_org("Small")
    big = make_org("Big")
    for _ in range(3):
        make_contact(organization_id=big)
    make_contact(organization_id=small)
    rows = client.get("/api/organizations", params={"sort": "contacts", "dir": "desc"}).json()["items"]
    assert [(o["name"], o["contacts"]) for o in rows] == [("Big", 3), ("Small", 1)]
    make_deal("For small", organization_id=small)
    make_deal("For big", organization_id=big)
    make_deal("For nobody")
    by_org = client.get("/api/deals", params={"sort": "organization"}).json()["items"]
    assert [d["name"] for d in by_org] == ["For big", "For small", "For nobody"]


def test_the_status_filter_and_its_counts_follow_the_search(client, make_contact):
    for name, status in [
        ("Ana Lead", "lead"),
        ("Ana Customer", "customer"),
        ("Bo Lead", "lead"),
        ("Cy Qualified", "qualified"),
    ]:
        make_contact(name, status=status)
    body = client.get("/api/contacts", params={"status": "lead"}).json()
    assert {c["name"] for c in body["items"]} == {"Ana Lead", "Bo Lead"}
    assert body["total"] == 2
    assert body["status_counts"] == {"all": 4, "lead": 2, "qualified": 1, "customer": 1}
    searched = client.get("/api/contacts", params={"status": "customer", "q": "ana"}).json()
    assert [c["name"] for c in searched["items"]] == ["Ana Customer"]
    assert searched["status_counts"] == {"all": 2, "lead": 1, "qualified": 0, "customer": 1}
    assert client.get("/api/contacts", params={"status": "vip"}).status_code == 422


def test_late_deals_are_flagged_in_the_list(client, make_deal):
    make_deal("Late", stage="proposal", close_date=date(2026, 11, 26) - timedelta(days=1))
    make_deal("Won long ago", stage="won", close_date=date(2026, 1, 1))
    items = {d["name"]: d["late"] for d in client.get("/api/deals").json()["items"]}
    assert items == {"Late": True, "Won long ago": False}
