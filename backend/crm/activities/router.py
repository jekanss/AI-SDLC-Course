from fastapi import APIRouter, Response

from backend.core import db
from backend.core.auth import CurrentPerson

from . import service, timeline
from .schemas import Activity, ActivityIn, ActivityPatch, Timeline

router = APIRouter(tags=["activities"])


@router.post("/activities", response_model=Activity, status_code=201)
def create_activity(data: ActivityIn, person: CurrentPerson) -> Activity:
    with db.transaction() as conn:
        return service.create(conn, data, person)


@router.patch("/activities/{activity_id}", response_model=Activity)
def update_activity(activity_id: int, data: ActivityPatch, person: CurrentPerson) -> Activity:
    with db.transaction() as conn:
        return service.update(conn, activity_id, data, person)


@router.delete("/activities/{activity_id}", status_code=204, response_class=Response)
def delete_activity(activity_id: int) -> Response:
    with db.transaction() as conn:
        service.delete(conn, activity_id)
    return Response(status_code=204)


@router.get("/contacts/{contact_id}/timeline", response_model=Timeline, tags=["contacts"])
def contact_timeline(contact_id: int) -> Timeline:
    with db.reading() as conn:
        return timeline.for_contact(conn, contact_id)


@router.get("/deals/{deal_id}/timeline", response_model=Timeline, tags=["deals"])
def deal_timeline(deal_id: int) -> Timeline:
    with db.reading() as conn:
        return timeline.for_deal(conn, deal_id)
