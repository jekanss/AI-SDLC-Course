def test_the_four_counts_change_after_a_create_and_a_delete(client, make_org, make_contact, make_deal):
    assert client.get("/api/counts").json() == {
        "organizations": 0,
        "contacts": 0,
        "deals": 0,
        "open_deals": 0,
    }
    make_org()
    make_contact()
    make_deal(stage="proposal")
    make_deal(stage="won")
    assert client.get("/api/counts").json() == {
        "organizations": 1,
        "contacts": 1,
        "deals": 2,
        "open_deals": 1,
    }
    created = client.post("/api/deals", json={"name": "New", "value": 1, "close_date": "2026-12-01"}).json()
    assert client.get("/api/counts").json()["open_deals"] == 2
    client.delete(f"/api/deals/{created['deal']['id']}")
    client.delete("/api/organizations/1")
    assert client.get("/api/counts").json() == {
        "organizations": 0,
        "contacts": 1,
        "deals": 2,
        "open_deals": 1,
    }
