from fastapi import APIRouter

from backend.core import db

from . import service
from .schemas import Counts

router = APIRouter(tags=["counts"])


@router.get("/counts", response_model=Counts)
def get_counts() -> Counts:
    with db.transaction() as conn:
        return service.counts(conn)
