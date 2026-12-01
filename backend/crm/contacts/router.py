from typing import Annotated

from fastapi import APIRouter, Query, Response

from backend.core import db
from backend.core.auth import CurrentPerson
from backend.core.listing import Direction

from . import service
from .schemas import (
    ContactDetail,
    ContactIn,
    ContactOption,
    ContactPage,
    ContactPatch,
    ContactSort,
    Status,
)

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=ContactPage)
def list_contacts(
    q: str | None = None,
    status: Status | None = None,
    sort: ContactSort | None = None,
    direction: Annotated[Direction, Query(alias="dir")] = "asc",
    page: int = 1,
) -> ContactPage:
    with db.reading() as conn:
        return service.list_page(conn, q, status, sort, direction, page)


@router.get("/options", response_model=list[ContactOption])
def contact_options(q: str | None = None) -> list[ContactOption]:
    with db.reading() as conn:
        return service.options(conn, q)


@router.post("", response_model=ContactDetail, status_code=201)
def create_contact(data: ContactIn, person: CurrentPerson) -> ContactDetail:
    with db.transaction() as conn:
        return service.create(conn, data, person)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int) -> ContactDetail:
    with db.reading() as conn:
        return service.detail(conn, contact_id)


@router.patch("/{contact_id}", response_model=ContactDetail)
def update_contact(contact_id: int, data: ContactPatch, person: CurrentPerson) -> ContactDetail:
    with db.transaction() as conn:
        return service.update(conn, contact_id, data, person)


@router.delete("/{contact_id}", status_code=204, response_class=Response)
def delete_contact(contact_id: int) -> Response:
    with db.transaction() as conn:
        service.delete(conn, contact_id)
    return Response(status_code=204)
