"""The routes that come before the CRM: the settings the browser needs, the
health check, local sign-in and the signed-in person.

``config``, ``health`` and ``auth/local`` answer without a session; ``me`` needs one.
"""

from typing import Literal

import sqlalchemy as sa
from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict

from . import config, db
from .auth import LOCAL_PASSWORD, LOCAL_PERSON, CurrentPerson, issue_local_token
from .errors import INVALID_CREDENTIALS, ApiError, not_found
from .hosts import host_name
from .schemas import ErrorBody, Model
from .users import Person

router = APIRouter()


class ClientConfig(Model):
    """What the browser needs to sign in. Only the publishable key ever reaches it."""

    supabase_url: str | None
    supabase_publishable_key: str | None
    auth: Literal["supabase", "local"]


class Health(Model):
    status: Literal["ok"]


class LocalSignIn(BaseModel):
    # Unlike the other requests, text isn't trimmed: a password is taken as typed.
    model_config = ConfigDict(extra="forbid")

    email: str
    password: str


class LocalSession(Model):
    access_token: str
    # Seconds since 1970, as Supabase gives its own.
    expires_at: int


@router.get("/config")
def get_config() -> ClientConfig:
    return ClientConfig(
        supabase_url=config.supabase_url(),
        supabase_publishable_key=config.supabase_publishable_key(),
        auth=config.auth_mode(),
    )


@router.get("/health")
def get_health() -> Health:
    """Answers once the database does. Render uses it to know the service is up."""
    with db.reading() as conn:
        conn.execute(sa.select(1))
    return Health(status="ok")


def _is_local_request(request: Request) -> bool:
    return host_name(request.headers.get("host", "")) in config.DEFAULT_ALLOWED_HOSTS


@router.post("/auth/local", responses={401: {"model": ErrorBody, "description": "Wrong email or password"}})
def sign_in_locally(body: LocalSignIn, request: Request) -> LocalSession:
    """Signs in the local test user (decision 20): only with ``ACCOUNTABLE_AUTH=local``,
    and only for a request addressed to this computer. Otherwise it doesn't exist."""
    if config.auth_mode() != "local" or not _is_local_request(request):
        raise not_found()
    if body.email.strip().lower() != LOCAL_PERSON.email or body.password != LOCAL_PASSWORD:
        raise ApiError(401, INVALID_CREDENTIALS)
    token = issue_local_token(LOCAL_PERSON)
    return LocalSession(access_token=token.access_token, expires_at=token.expires_at)


@router.get("/me", responses={401: {"model": ErrorBody, "description": "Signed out"}})
def get_me(person: CurrentPerson) -> Person:
    return person
