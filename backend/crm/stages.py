"""The pipeline's stages, in order, with each one's usual probability of close."""

from typing import Literal

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]

STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation", "won", "lost")

USUAL_PROBABILITY: dict[str, int] = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

OPEN_STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES: tuple[str, ...] = ("won", "lost")

# The funnel's bands: every open stage, then Won.
FUNNEL_STAGES: tuple[str, ...] = (*OPEN_STAGES, "won")

STATUSES: tuple[str, ...] = ("lead", "qualified", "customer")
ACTIVITY_TYPES: tuple[str, ...] = ("note", "call", "email")


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def stage_index(stage: str) -> int:
    return STAGES.index(stage)
