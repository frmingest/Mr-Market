"""S108-T1: when a look back is due (S108-AC1). Days are made up; the expected ones are written out by hand."""

from __future__ import annotations

from datetime import UTC, date, datetime

import pytest

from app.engine.world_rules.look_back_v1 import add_months, due
from app.facts.market.oslo_clock import oslo_time

D = date.fromisoformat
NONE: tuple[str, ...] = ()

CASES: dict[str, tuple[str, str, tuple[str, ...], str | None]] = {
    "the_day_itself": ("2026-12-23", "2026-12-23", NONE, None),
    "day_before_six": ("2026-12-23", "2027-06-22", NONE, None),
    "day_of_six": ("2026-12-23", "2027-06-23", NONE, "six"),
    "day_after_six": ("2026-12-23", "2027-06-24", NONE, "six"),
    "day_before_twelve": ("2026-12-23", "2027-12-22", NONE, "six"),
    "day_of_twelve": ("2026-12-23", "2027-12-23", NONE, "twelve"),
    "day_after_twelve": ("2026-12-23", "2027-12-24", NONE, "twelve"),
    "years_later": ("2026-12-23", "2031-01-01", NONE, "twelve"),
    "six_answered": ("2026-12-23", "2027-06-23", ("six",), None),
    "six_answered_to_the_last_day": ("2026-12-23", "2027-12-22", ("six",), None),
    "six_answered_then_twelve": ("2026-12-23", "2027-12-23", ("six",), "twelve"),
    "both_answered": ("2026-12-23", "2029-12-23", ("six", "twelve"), None),
    "twelve_only_answered": ("2026-12-23", "2027-12-23", ("twelve",), None),
    "twelve_answered_then_the_clock_went_back": (
        "2026-12-23",
        "2027-06-23",
        ("twelve",),
        None,
    ),
    # 31 August: February has no 31st, so the last day of February.
    "aug_31_day_before": ("2026-08-31", "2027-02-27", NONE, None),
    "aug_31_day_of": ("2026-08-31", "2027-02-28", NONE, "six"),
    "aug_31_leap_day_before": ("2027-08-31", "2028-02-28", NONE, None),
    "aug_31_leap_day_of": ("2027-08-31", "2028-02-29", NONE, "six"),
    # Twelve months count from the why's own day, not from the shortened six-month one.
    "aug_31_day_before_twelve": ("2026-08-31", "2027-08-30", NONE, "six"),
    "aug_31_twelve": ("2026-08-31", "2027-08-31", NONE, "twelve"),
    # 29 February
    "feb_29_six": ("2028-02-29", "2028-08-29", NONE, "six"),
    "feb_29_day_before_twelve": ("2028-02-29", "2029-02-27", NONE, "six"),
    "feb_29_twelve": ("2028-02-29", "2029-02-28", NONE, "twelve"),
    # The clock went back: nothing is due before the why.
    "before_the_why": ("2026-12-23", "2026-01-01", NONE, None),
}


@pytest.mark.parametrize("case", list(CASES))
def test_s108_ac1_due(case: str) -> None:
    written, today, answered, expected = CASES[case]
    assert due(D(written), D(today), answered) == expected


def test_s108_ac1_a_new_why_starts_its_own_months() -> None:
    """The first why is due on this day; the one pinned over it the week before is not."""
    today = D("2027-06-23")
    assert due(D("2026-12-23"), today, NONE) == "six"
    assert due(D("2027-06-16"), today, NONE) is None


@pytest.mark.parametrize(
    ("at", "expected"),
    [
        (datetime(2027, 6, 22, 21, 59, tzinfo=UTC), None),  # 23:59 in Oslo, summer
        (datetime(2027, 6, 22, 22, 0, tzinfo=UTC), "six"),  # midnight in Oslo
        (datetime(2027, 12, 22, 22, 59, tzinfo=UTC), "six"),  # 23:59 in Oslo, winter
        (datetime(2027, 12, 22, 23, 0, tzinfo=UTC), "twelve"),
    ],
)
def test_s108_ac1_the_day_turns_at_oslo_midnight(
    at: datetime, expected: str | None
) -> None:
    assert due(D("2026-12-23"), oslo_time(at).date(), NONE) == expected


@pytest.mark.parametrize(
    ("day", "months", "expected"),
    [
        ("2026-01-31", 1, "2026-02-28"),
        ("2026-12-01", 1, "2027-01-01"),
        ("2026-06-30", 6, "2026-12-30"),
        ("2026-07-31", 6, "2027-01-31"),
        ("2026-12-31", 12, "2027-12-31"),
        ("2026-12-31", 0, "2026-12-31"),
    ],
)
def test_s108_ac1_add_months(day: str, months: int, expected: str) -> None:
    assert add_months(D(day), months) == D(expected)
