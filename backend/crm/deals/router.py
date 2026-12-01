from typing import Annotated

from fastapi import APIRouter, Query, Response

from backend.core import db
from backend.core.auth import CurrentPerson
from backend.core.listing import Direction
from backend.core.schemas import Option

from . import service
from .schemas import DealDetail, DealIn, DealPage, DealPatch, DealSaved, DealSort

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=DealPage)
def list_deals(
    q: str | None = None,
    sort: DealSort | None = None,
    direction: Annotated[Direction, Query(alias="dir")] = "asc",
    page: int = 1,
) -> DealPage:
    with db.reading() as conn:
        return service.list_page(conn, q, sort, direction, page)


@router.get("/options", response_model=list[Option])
def deal_options(q: str | None = None) -> list[Option]:
    with db.reading() as conn:
        return service.options(conn, q)


@router.post("", response_model=DealSaved, status_code=201)
def create_deal(data: DealIn, person: CurrentPerson) -> DealSaved:
    with db.transaction() as conn:
        return service.create(conn, data, person)


@router.get("/{deal_id}", response_model=DealDetail)
def get_deal(deal_id: int) -> DealDetail:
    with db.reading() as conn:
        return service.detail(conn, deal_id)


@router.patch("/{deal_id}", response_model=DealSaved)
def update_deal(deal_id: int, data: DealPatch, person: CurrentPerson) -> DealSaved:
    with db.transaction() as conn:
        return service.update(conn, deal_id, data, person)


@router.delete("/{deal_id}", status_code=204, response_class=Response)
def delete_deal(deal_id: int, person: CurrentPerson) -> Response:
    with db.transaction() as conn:
        service.delete(conn, deal_id, person)
    return Response(status_code=204)
