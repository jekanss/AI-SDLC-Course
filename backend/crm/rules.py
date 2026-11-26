"""Pure functions for the CRM's rules. None of them touches the database."""

from collections.abc import Iterable, Sequence
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

from .stages import FUNNEL_STAGES, OPEN_STAGES, USUAL_PROBABILITY, is_open

UPCOMING_DAYS = 7


def usual_probability(stage: str) -> int:
    return USUAL_PROBABILITY[stage]


def round_half_up(value: Decimal | int | float) -> int:
    return int(Decimal(value).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def expected_revenue(deals: Iterable[tuple[int, int]]) -> int:
    """The expected revenue of (value, probability) pairs: summed first, rounded once."""
    total = sum((Decimal(value) * probability for value, probability in deals), Decimal(0))
    return round_half_up(total / 100)


def is_late(stage: str, close_date: date, today: date) -> bool:
    """An open deal whose close date is before today. Won and Lost are never late."""
    return is_open(stage) and close_date < today


def probability_after_change(new_stage: str, current: int, sent: int | None) -> int:
    """The probability after a stage change.

    A figure sent with the change, and different from the deal's current one, is
    kept. Otherwise the deal takes the new stage's usual probability.
    """
    if sent is not None and sent != current:
        return sent
    return usual_probability(new_stage)


def clamp_index(index: int, length: int) -> int:
    return max(0, min(index, length))


def reorder(
    columns: dict[str, list[int]], deal_id: int, to_stage: str, index: int
) -> dict[str, list[int]]:
    """Moves ``deal_id`` to ``index`` in ``to_stage``'s column and returns the new columns.

    ``index`` is the place in the destination column once the card has left its
    old place, and it's clamped to that column's length. The input isn't changed.
    """
    result = {stage: [i for i in ids if i != deal_id] for stage, ids in columns.items()}
    target = result.setdefault(to_stage, [])
    target.insert(clamp_index(index, len(target)), deal_id)
    return result


def funnel_reach(current_stage: str, history: Sequence[tuple[str, str]]) -> int:
    """How far a deal reached in the funnel, as an index into ``FUNNEL_STAGES``.

    A deal reaches every stage up to the furthest open stage it has been in,
    from its stage changes (from, to) and its current stage. A deal in Won
    reaches every stage, Won included. A Lost deal that never was in an open
    stage counts as having reached New, since every deal starts there.
    """
    if current_stage == "won":
        return FUNNEL_STAGES.index("won")
    seen = {current_stage, *(s for change in history for s in change)}
    reached = [OPEN_STAGES.index(s) for s in seen if s in OPEN_STAGES]
    return max(reached, default=0)


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """"overdue", "upcoming" (today to 7 days from now), or None when it isn't shown."""
    if follow_up_date is None or done:
        return None
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return None


def add_months(day: date, months: int) -> date:
    """The first of the month ``months`` after ``day``'s month."""
    total = day.year * 12 + (day.month - 1) + months
    return date(total // 12, total % 12 + 1, 1)


def last_12_months(today: date) -> list[date]:
    """The first day of each of the last 12 months, the current one last."""
    first = add_months(today, -11)
    return [add_months(first, i) for i in range(12)]
