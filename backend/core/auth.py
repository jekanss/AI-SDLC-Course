"""Who is signed in: the session check on every request (decision 21).

The browser sends its access token as ``Authorization: Bearer <token>``.
``current_person`` checks it and gives the person it names, or answers 401
``unauthenticated``. The person always comes from the token, never from the
request's body, query or other headers.

- **supabase** mode checks Supabase's token against the project's public
  signing keys, which it fetches from Supabase and keeps for an hour.
- **local** mode (``ACCOUNTABLE_AUTH=local``, the tests and ``npm run dev:local``)
  checks tokens this process signed itself, with a key made when it starts
  (decision 20), so they don't outlive the server.
"""

import logging
import secrets
import time
from dataclasses import dataclass
from typing import Annotated, Any

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import config, db
from .errors import unauthenticated
from .users import Person, is_remembered, remember

log = logging.getLogger("accountable")

# Supabase's access tokens are issued for this audience.
AUDIENCE = "authenticated"
# Supabase signs with asymmetric keys; a symmetric algorithm is never accepted from it.
SUPABASE_ALGORITHMS = ["ES256", "RS256"]
# The project's public keys are kept this long before they're fetched again.
KEYS_LIFESPAN_SECONDS = 3600
# A token with an unknown key id fetches the keys again, at most this often, so
# made-up key ids can't make the backend call Supabase on every request.
UNKNOWN_KEY_COOLDOWN_SECONDS = 30
KEYS_TIMEOUT_SECONDS = 10

# Local sign-in: one test user, with a password written in the repo that works
# nowhere else (decision 20).
LOCAL_PERSON = Person(id="local-sam-taylor", name="Sam Taylor", email="sam@example.com")
LOCAL_PASSWORD = "accountable-local"
LOCAL_ISSUER = "accountable-local"
LOCAL_ALGORITHM = "HS256"
LOCAL_TOKEN_SECONDS = 12 * 60 * 60
# Made when the process starts, so a local token never outlives the server.
_LOCAL_KEY = secrets.token_bytes(32)

_bearer = HTTPBearer(auto_error=False, description="The session's access token")


def name_from_claims(claims: dict[str, Any]) -> str:
    """``full_name`` in the user metadata, or the email before the @ (decision 19)."""
    metadata = claims.get("user_metadata") or {}
    full_name = metadata.get("full_name") if isinstance(metadata, dict) else None
    if isinstance(full_name, str) and full_name.strip():
        return full_name.strip()
    return str(claims.get("email") or "").split("@", 1)[0]


def _person(claims: dict[str, Any]) -> Person:
    return Person(id=claims["sub"], name=name_from_claims(claims), email=str(claims.get("email") or ""))


_key_clients: dict[str, jwt.PyJWKClient] = {}


def _key_client(project_url: str) -> jwt.PyJWKClient:
    """The project's public keys, fetched once and kept for an hour."""
    client = _key_clients.get(project_url)
    if client is None:
        client = _key_clients[project_url] = jwt.PyJWKClient(
            f"{project_url}/auth/v1/.well-known/jwks.json",
            lifespan=KEYS_LIFESPAN_SECONDS,
            cooldown_duration=UNKNOWN_KEY_COOLDOWN_SECONDS,
            timeout=KEYS_TIMEOUT_SECONDS,
        )
    return client


def _supabase_claims(token: str) -> dict[str, Any]:
    project_url = config.supabase_url()
    if project_url is None:
        raise RuntimeError("SUPABASE_URL isn't set, so no session can be checked")
    try:
        key = _key_client(project_url).get_signing_key_from_jwt(token)
    except jwt.PyJWKClientConnectionError:
        # Supabase out of reach isn't the person's fault: a 500, logged, not a sign-out.
        raise
    except (jwt.PyJWKClientError, jwt.InvalidTokenError) as exc:
        raise unauthenticated() from exc
    return jwt.decode(
        token,
        key,
        algorithms=SUPABASE_ALGORITHMS,
        audience=AUDIENCE,
        issuer=f"{project_url}/auth/v1",
        options={"require": ["exp", "iss", "aud", "sub"]},
    )


def _local_claims(token: str) -> dict[str, Any]:
    return jwt.decode(
        token,
        _LOCAL_KEY,
        algorithms=[LOCAL_ALGORITHM],
        audience=AUDIENCE,
        issuer=LOCAL_ISSUER,
        options={"require": ["exp", "iss", "aud", "sub"]},
    )


def person_from_token(token: str) -> Person:
    """The person the token names, or ``ApiError`` 401 ``unauthenticated``."""
    try:
        claims = _local_claims(token) if config.auth_mode() == "local" else _supabase_claims(token)
    except jwt.InvalidTokenError as exc:
        raise unauthenticated() from exc
    return _person(claims)


@dataclass(frozen=True)
class LocalToken:
    access_token: str
    # Seconds since 1970, as Supabase gives its own.
    expires_at: int


def issue_local_token(person: Person) -> LocalToken:
    """A token for ``person``, signed with this process's key. Local mode only."""
    expires_at = int(time.time()) + LOCAL_TOKEN_SECONDS
    claims = {
        "sub": person.id,
        "email": person.email,
        "user_metadata": {"full_name": person.name},
        "aud": AUDIENCE,
        "iss": LOCAL_ISSUER,
        "exp": expires_at,
    }
    return LocalToken(access_token=jwt.encode(claims, _LOCAL_KEY, algorithm=LOCAL_ALGORITHM), expires_at=expires_at)


def _keep_remembered(person: Person) -> None:
    """Most requests only read: the write lock is taken only when the row must change."""
    with db.reading() as conn:
        if is_remembered(conn, person):
            return
    with db.transaction() as conn:
        remember(conn, person)


def current_person(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> Person:
    """FastAPI dependency: the signed-in person, or 401 ``unauthenticated``.

    It also keeps the person's ``users`` row up to date, so a record they save can
    point at it.
    """
    if credentials is None:
        raise unauthenticated()
    person = person_from_token(credentials.credentials)
    _keep_remembered(person)
    return person


CurrentPerson = Annotated[Person, Depends(current_person)]
