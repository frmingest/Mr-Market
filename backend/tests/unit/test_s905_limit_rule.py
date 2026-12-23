"""S905-AC11: the limit rule, pure, and the slots that keep the times."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from app.records.my_data.limit_rule import (
    CHANGES_AN_HOUR,
    COPIES_AN_HOUR,
    Slots,
    full,
)

NOW = datetime(2026, 12, 23, 12, 0, tzinfo=UTC)
MINUTE = timedelta(minutes=1)


@pytest.mark.parametrize(
    ("ages", "most", "expected"),
    [
        ([], 1, False),
        ([1], 1, True),
        ([1, 2, 3, 4], 5, False),
        ([1, 2, 3, 4, 59], 5, True),
        ([1, 2, 3, 4, 60], 5, False),  # an hour old no longer counts
    ],
)
def test_s905_ac11_limit_rule(ages: list[int], most: int, expected: bool) -> None:
    assert full([NOW - a * MINUTE for a in ages], NOW, most) is expected


def test_s905_ac11_the_numbers_are_the_specs() -> None:
    assert (COPIES_AN_HOUR, CHANGES_AN_HOUR) == (10, 5)


def test_s905_ac11_a_slot_given_back_can_be_taken_again() -> None:
    slots = Slots(1)
    assert slots.take(NOW) is True
    assert slots.take(NOW) is False
    slots.give_back(NOW)
    assert slots.take(NOW + MINUTE) is True
    assert slots.take(NOW + 60 * MINUTE) is False
    assert slots.take(NOW + 61 * MINUTE) is True
