"""S109-T1: what the marketplace may show of a stored close. Made-up numbers."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal

import pytest

from app.world.market_price import StoredClose, price_fact

TODAY = date(2026, 12, 7)


@pytest.mark.parametrize(
    ("age", "reason"),
    [
        (0, None),
        (5, None),
        (6, "price is older than 5 days"),
        (-1, "price date is after the as-of day"),
    ],
)
def test_s109_t1_an_old_or_future_price_is_unknown(
    age: int, reason: str | None
) -> None:
    day = TODAY - timedelta(days=age)
    fact = price_fact(StoredClose(Decimal(40), "NOK", day), TODAY)
    assert fact.reason == reason
    assert (fact.amount, fact.as_of) == ((None, None) if reason else ("40", day))


def test_s109_t1_no_stored_price_is_unknown_not_zero() -> None:
    fact = price_fact(None, TODAY)
    assert (fact.amount, fact.reason) == (None, "no price stored")


@pytest.mark.parametrize(
    ("stored", "shown"),
    [
        ("40.0500000000", "40.05"),
        ("1200", "1200"),
        ("1200.0000000000", "1200"),
        ("0.0000000001", "0.0000000001"),
        ("1.2E+3", "1200"),
    ],
)
def test_s109_t1_trailing_zeros_go_and_no_digit_is_lost(
    stored: str, shown: str
) -> None:
    fact = price_fact(StoredClose(Decimal(stored), "NOK", TODAY), TODAY)
    assert fact.amount == shown
    assert Decimal(shown) == Decimal(stored)
