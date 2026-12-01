"""The users table follows the token's name and email (decision 19)."""

import sqlalchemy as sa

from backend.core import db
from backend.core.users import SAMPLE_DATA_USER, Person, remember, users
from backend.tests.conftest import ANA, SAM


def _rows() -> dict[str, tuple]:
    with db.reading() as conn:
        return {
            r.id: (r.name, r.email, r.created_at, r.updated_at)
            for r in conn.execute(sa.select(users).order_by(users.c.id))
        }


def test_the_sample_data_has_its_own_author(engine):
    rows = _rows()
    assert list(rows) == ["sample-data"]
    assert rows["sample-data"][:2] == ("Sample data", "")
    assert SAMPLE_DATA_USER == Person(id="sample-data", name="Sample data", email="")


def test_the_first_request_adds_the_persons_row(client):
    assert SAM.id not in _rows()
    client.get("/api/counts")
    assert _rows()[SAM.id][:2] == ("Sam Taylor", "sam@example.com")


def test_an_unchanged_name_writes_nothing(client):
    client.get("/api/counts")
    before = _rows()
    client.get("/api/me")
    client.get("/api/counts")
    assert _rows() == before


def test_a_changed_name_or_email_updates_the_row(client, client_as):
    client_as(ANA).get("/api/me")
    created, updated = _rows()[ANA.id][2:]

    renamed = Person(id=ANA.id, name="Ana Ruiz Pérez", email="ana.perez@example.com")
    assert client_as(renamed).get("/api/me").json()["name"] == "Ana Ruiz Pérez"

    name, email, created_after, updated_after = _rows()[ANA.id]
    assert (name, email) == ("Ana Ruiz Pérez", "ana.perez@example.com")
    assert created_after == created
    assert updated_after > updated


def test_a_refused_request_adds_no_row(anonymous_client):
    anonymous_client.get("/api/counts")
    anonymous_client.get("/api/counts", headers={"Authorization": "Bearer wrong"})
    assert list(_rows()) == ["sample-data"]


def test_remember_adds_then_updates_only_on_a_change(engine):
    with db.transaction() as conn:
        remember(conn, ANA)
        remember(conn, ANA)
    first = _rows()[ANA.id]
    with db.transaction() as conn:
        remember(conn, ANA)
    assert _rows()[ANA.id] == first
    with db.transaction() as conn:
        remember(conn, Person(id=ANA.id, name="Ana R.", email=ANA.email))
    assert _rows()[ANA.id][0] == "Ana R."
    assert len(_rows()) == 2
