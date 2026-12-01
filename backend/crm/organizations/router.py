from typing import Annotated

from fastapi import APIRouter, Query, Response

from backend.core import db
from backend.core.auth import CurrentPerson
from backend.core.listing import Direction
from backend.core.schemas import Option

from . import service
from .schemas import (
    OrganizationDetail,
    OrganizationIn,
    OrganizationPage,
    OrganizationPatch,
    OrganizationSort,
)

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("", response_model=OrganizationPage)
def list_organizations(
    q: str | None = None,
    sort: OrganizationSort | None = None,
    direction: Annotated[Direction, Query(alias="dir")] = "asc",
    page: int = 1,
) -> OrganizationPage:
    with db.reading() as conn:
        return service.list_page(conn, q, sort, direction, page)


# /options and /industries come before /{organization_id}, or they'd be read as an id.
@router.get("/options", response_model=list[Option])
def organization_options(q: str | None = None) -> list[Option]:
    with db.reading() as conn:
        return service.options(conn, q)


@router.get("/industries", response_model=list[str])
def organization_industries() -> list[str]:
    with db.reading() as conn:
        return service.industries(conn)


@router.post("", response_model=OrganizationDetail, status_code=201)
def create_organization(data: OrganizationIn, person: CurrentPerson) -> OrganizationDetail:
    with db.transaction() as conn:
        return service.create(conn, data, person)


@router.get("/{organization_id}", response_model=OrganizationDetail)
def get_organization(organization_id: int) -> OrganizationDetail:
    with db.reading() as conn:
        return service.detail(conn, organization_id)


@router.patch("/{organization_id}", response_model=OrganizationDetail)
def update_organization(organization_id: int, data: OrganizationPatch, person: CurrentPerson) -> OrganizationDetail:
    with db.transaction() as conn:
        return service.update(conn, organization_id, data, person)


@router.delete("/{organization_id}", status_code=204, response_class=Response)
def delete_organization(organization_id: int) -> Response:
    with db.transaction() as conn:
        service.delete(conn, organization_id)
    return Response(status_code=204)
