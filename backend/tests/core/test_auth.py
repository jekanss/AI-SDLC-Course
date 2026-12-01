"""The session check (decision 21): Supabase's tokens checked against the project's
public keys, served here by a fake JWKS endpoint on this computer, and local tokens."""

import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

from backend.core import auth
from backend.tests.conftest import SAM, bearer

USER_ID = "7d4b7a8e-1c2f-4e0a-9a51-2f7f3c1b9e10"


class Keys:
    """A signing key, with its public half as a JWK."""

    def __init__(self, kid: str):
        self.kid = kid
        self.private = ec.generate_private_key(ec.SECP256R1())

    def jwk(self) -> dict:
        return {**ECAlgorithm.to_jwk(self.private.public_key(), as_dict=True), "kid": self.kid, "alg": "ES256"}


class FakeSupabase:
    """Serves ``/auth/v1/.well-known/jwks.json`` and counts the fetches."""

    def __init__(self):
        self.keys: list[Keys] = [Keys("key-1")]
        self.fetches = 0
        self.down = False
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                if fake.down or self.path != "/auth/v1/.well-known/jwks.json":
                    self.send_error(503 if fake.down else 404)
                    return
                fake.fetches += 1
                body = json.dumps({"keys": [k.jwk() for k in fake.keys]}).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, format: str, *args: object) -> None:
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True).start()

    def token(self, keys: Keys | None = None, **claims) -> str:
        keys = keys or self.keys[0]
        values = {
            "sub": USER_ID,
            "email": "ana.ruiz@example.com",
            "user_metadata": {"full_name": "Ana Ruiz"},
            "aud": "authenticated",
            "iss": f"{self.url}/auth/v1",
            "exp": int(time.time()) + 3600,
            "role": "authenticated",
            **claims,
        }
        return jwt.encode(values, keys.private, algorithm="ES256", headers={"kid": keys.kid})

    def close(self):
        self.server.shutdown()
        self.server.server_close()


@pytest.fixture
def supabase(monkeypatch):
    fake = FakeSupabase()
    monkeypatch.delenv("ACCOUNTABLE_AUTH")
    monkeypatch.setenv("SUPABASE_URL", fake.url)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "the-publishable-key-of-32-chars!")
    yield fake
    fake.close()


def _me(client, token: str | None):
    headers = {"Authorization": f"Bearer {token}"} if token is not None else {}
    return client.get("/api/me", headers=headers)


def _is_unauthenticated(response) -> bool:
    return response.status_code == 401 and response.json() == {"error": {"code": "unauthenticated", "fields": {}}}


def test_a_valid_supabase_token_gives_the_person(anonymous_client, supabase):
    r = _me(anonymous_client, supabase.token())
    assert r.status_code == 200
    assert r.json() == {"id": USER_ID, "name": "Ana Ruiz", "email": "ana.ruiz@example.com"}


@pytest.mark.parametrize("metadata", [{}, {"full_name": "  "}, None])
def test_a_person_with_no_full_name_gets_the_email_before_the_at(anonymous_client, supabase, metadata):
    r = _me(anonymous_client, supabase.token(user_metadata=metadata))
    assert r.json()["name"] == "ana.ruiz"


def test_a_missing_or_malformed_header_is_refused(anonymous_client, supabase):
    assert _is_unauthenticated(anonymous_client.get("/api/me"))
    assert _is_unauthenticated(anonymous_client.get("/api/me", headers={"Authorization": "Basic YW5hOnB3"}))
    assert _is_unauthenticated(anonymous_client.get("/api/me", headers={"Authorization": "Bearer"}))
    assert _is_unauthenticated(_me(anonymous_client, "not-a-token"))


def test_a_wrong_signature_is_refused(anonymous_client, supabase):
    impostor = Keys("key-1")  # the right key id, another key
    assert _is_unauthenticated(_me(anonymous_client, supabase.token(impostor)))


def test_an_expired_token_is_refused(anonymous_client, supabase):
    assert _is_unauthenticated(_me(anonymous_client, supabase.token(exp=int(time.time()) - 60)))


def test_another_projects_token_is_refused(anonymous_client, supabase):
    other_issuer = supabase.token(iss="https://another.supabase.co/auth/v1")
    assert _is_unauthenticated(_me(anonymous_client, other_issuer))


def test_another_audience_is_refused(anonymous_client, supabase):
    assert _is_unauthenticated(_me(anonymous_client, supabase.token(aud="anon")))


def test_a_token_signed_with_a_shared_secret_is_refused(anonymous_client, supabase):
    claims = jwt.decode(supabase.token(), options={"verify_signature": False})
    forged = jwt.encode(claims, "the-publishable-key-of-32-chars!", algorithm="HS256", headers={"kid": "key-1"})
    assert _is_unauthenticated(_me(anonymous_client, forged))


def test_a_local_token_is_refused_in_supabase_mode(anonymous_client, supabase):
    assert _is_unauthenticated(anonymous_client.get("/api/me", headers=bearer(SAM)))


def test_the_keys_are_fetched_once_and_kept(anonymous_client, supabase):
    for _ in range(3):
        assert _me(anonymous_client, supabase.token()).status_code == 200
    assert supabase.fetches == 1


def test_an_unknown_key_id_fetches_the_keys_again_once(anonymous_client, supabase, monkeypatch):
    # As if the keys were fetched longer ago than the cooldown.
    monkeypatch.setattr(auth, "UNKNOWN_KEY_COOLDOWN_SECONDS", 0)
    assert _me(anonymous_client, supabase.token()).status_code == 200
    assert supabase.fetches == 1

    # Supabase rotates its keys: the new key id makes the backend fetch them again.
    rotated = Keys("key-2")
    supabase.keys.append(rotated)
    assert _me(anonymous_client, supabase.token(rotated)).status_code == 200
    assert supabase.fetches == 2

    # A key id Supabase doesn't have: fetched again once, then refused.
    assert _is_unauthenticated(_me(anonymous_client, supabase.token(Keys("key-3"))))
    assert supabase.fetches == 3


def test_made_up_key_ids_dont_make_a_fetch_every_time(anonymous_client, supabase):
    assert _me(anonymous_client, supabase.token()).status_code == 200
    for n in range(3):
        assert _is_unauthenticated(_me(anonymous_client, supabase.token(Keys(f"made-up-{n}"))))
    assert supabase.fetches == 1


def test_supabase_out_of_reach_is_a_server_error_not_a_sign_out(engine, supabase):
    from fastapi.testclient import TestClient

    from backend.main import app

    token = supabase.token()
    supabase.down = True
    with TestClient(app, base_url="http://localhost", raise_server_exceptions=False) as client:
        r = _me(client, token)
    assert r.status_code == 500
    assert r.json()["error"]["code"] == "server_error"


def test_local_mode_accepts_its_own_tokens_only(anonymous_client, monkeypatch):
    assert _me(anonymous_client, auth.issue_local_token(SAM).access_token).json() == {
        "id": "local-sam-taylor",
        "name": "Sam Taylor",
        "email": "sam@example.com",
    }
    claims = {"sub": "x", "aud": "authenticated", "iss": "accountable-local", "exp": int(time.time()) + 60}
    assert _is_unauthenticated(
        _me(anonymous_client, jwt.encode(claims, "a-guessed-key-of-the-right-length!", algorithm="HS256"))
    )
    monkeypatch.setattr(auth, "LOCAL_TOKEN_SECONDS", -60)
    assert _is_unauthenticated(_me(anonymous_client, auth.issue_local_token(SAM).access_token))
