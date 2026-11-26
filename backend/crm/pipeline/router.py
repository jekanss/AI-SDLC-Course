from fastapi import APIRouter

from backend.core import db

from . import service
from .schemas import Board, Moved, MoveIn

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline", response_model=Board)
def get_pipeline() -> Board:
    with db.transaction() as conn:
        return service.board(conn)


@router.post("/deals/{deal_id}/move", response_model=Moved)
def move_deal(deal_id: int, data: MoveIn) -> Moved:
    """Moves a card, and returns the new board."""
    with db.transaction() as conn:
        return service.move(conn, deal_id, data.stage, data.index)
