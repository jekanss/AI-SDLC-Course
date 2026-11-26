from datetime import date, timedelta

import pytest

from backend.crm import rules
from backend.crm.stages import FUNNEL_STAGES, STAGES

TODAY = date(2026, 11, 26)


def test_each_stages_usual_probability():
    assert [rules.usual_probability(s) for s in STAGES] == [10, 25, 50, 75, 100, 0]


@pytest.mark.parametrize(
    ("stage", "close", "late"),
    [
        ("proposal", TODAY - timedelta(days=1), True),
        ("new", TODAY, False),
        ("negotiation", TODAY + timedelta(days=3), False),
        ("won", TODAY - timedelta(days=30), False),
        ("lost", TODAY - timedelta(days=30), False),
    ],
)
def test_late_or_not(stage, close, late):
    assert rules.is_late(stage, close, TODAY) is late


def test_expected_revenue_is_rounded_once():
    # 1,005 × 50% = 502.5 and 1,001 × 50% = 500.5: 1,003 together, not 503 + 501 = 1,004.
    assert rules.expected_revenue([(1005, 50), (1001, 50)]) == 1003
    assert rules.expected_revenue([(1005, 50)]) == 503  # halves go up
    assert rules.expected_revenue([(333, 10), (333, 10), (333, 10)]) == 100  # 99.9
    assert rules.expected_revenue([]) == 0


def test_probability_after_a_stage_change():
    assert rules.probability_after_change("negotiation", 50, None) == 75
    assert rules.probability_after_change("negotiation", 50, 50) == 75  # same as before: not kept
    assert rules.probability_after_change("negotiation", 50, 60) == 60  # sent and different: kept


COLUMNS = {"new": [1, 2, 3], "qualified": [4, 5], "proposal": []}


def test_reorder_within_a_column():
    assert rules.reorder(COLUMNS, 3, "new", 0)["new"] == [3, 1, 2]
    assert rules.reorder(COLUMNS, 1, "new", 1)["new"] == [2, 1, 3]
    assert COLUMNS["new"] == [1, 2, 3], "the input isn't changed"


def test_reorder_across_columns():
    moved = rules.reorder(COLUMNS, 2, "qualified", 1)
    assert moved["new"] == [1, 3]
    assert moved["qualified"] == [4, 2, 5]


def test_reorder_to_an_empty_column_and_to_the_end():
    assert rules.reorder(COLUMNS, 4, "proposal", 0)["proposal"] == [4]
    assert rules.reorder(COLUMNS, 1, "qualified", 2)["qualified"] == [4, 5, 1]


def test_reorder_with_an_index_beyond_the_end():
    assert rules.reorder(COLUMNS, 1, "qualified", 99)["qualified"] == [4, 5, 1]
    assert rules.reorder(COLUMNS, 1, "new", 99)["new"] == [2, 3, 1]
    assert rules.reorder(COLUMNS, 3, "new", -5)["new"] == [3, 1, 2]


def _reached(index: int) -> str:
    return FUNNEL_STAGES[index]


def test_how_far_a_deal_reached_in_the_funnel():
    lost_at_proposal = [("new", "qualified"), ("qualified", "proposal"), ("proposal", "lost")]
    assert _reached(rules.funnel_reach("lost", lost_at_proposal)) == "proposal"
    won_skipping = [("new", "proposal"), ("proposal", "won")]
    assert _reached(rules.funnel_reach("won", won_skipping)) == "won"
    assert _reached(rules.funnel_reach("lost", [])) == "new"
    assert _reached(rules.funnel_reach("qualified", [("new", "qualified")])) == "qualified"
    # Moved back from Negotiation to Proposal: it still reached Negotiation.
    back = [("new", "negotiation"), ("negotiation", "proposal")]
    assert _reached(rules.funnel_reach("proposal", back)) == "negotiation"


@pytest.mark.parametrize(
    ("days", "done", "state"),
    [
        (-1, False, "overdue"),
        (0, False, "upcoming"),
        (7, False, "upcoming"),
        (8, False, None),
        (-3, True, None),
        (2, True, None),
    ],
)
def test_follow_ups(days, done, state):
    assert rules.follow_up_state(TODAY + timedelta(days=days), done, TODAY) == state
    assert rules.follow_up_state(None, False, TODAY) is None


def test_the_last_12_months():
    months = rules.last_12_months(TODAY)
    assert months[0] == date(2025, 12, 1)
    assert months[-1] == date(2026, 11, 1)
    assert len(months) == 12
    assert rules.last_12_months(date(2026, 1, 31))[0] == date(2025, 2, 1)
