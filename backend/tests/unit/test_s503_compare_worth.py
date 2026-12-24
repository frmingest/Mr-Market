"""S503-T4: worth and price in one currency, and the belief limit. Made-up amounts (D-009)."""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal, localcontext

import pytest

from app.engine.world_rules.compare_worth_v1 import Compared, Rate, compare_worth

D = Decimal
DAY = date(2026, 12, 1)
WORTH = (D(8), D(10), D(12))
RATES = {
    "NOK": Rate(D(1), None),
    "USD": Rate(D(10), DAY),
    "SEK": Rate(D("0.95"), DAY - timedelta(days=2)),
}


def compared(
    price: str | None,
    worth: tuple[Decimal, Decimal, Decimal] = WORTH,
    worth_in: str = "NOK",
    price_in: str = "NOK",
) -> Compared:
    return compare_worth(
        worth,
        worth_in,
        None if price is None else D(price),
        price_in,
        owner_currency="NOK",
        rate_for=RATES.get,
    )


@pytest.mark.parametrize(
    ("middle", "price", "withheld"),
    [
        ("30", "10", False),  # exactly three times the price
        ("30.0000000001", "10", True),
        ("10", "30", False),  # exactly a third of it
        ("9.9999999999", "30", True),
        ("10", "10", False),
        ("30", None, False),  # nothing to judge by
        ("30", "0", False),
        ("30", "-1", False),
    ],
)
def test_s503_ac6_three_times_edges(
    middle: str, price: str | None, withheld: bool
) -> None:
    worth = (D(1), D(middle), D(99))
    assert compared(price, worth).withheld is withheld
    # the same edges when both sides are turned into NOK
    if price is not None:
        in_nok = str(D(price) * 10)
        assert compared(in_nok, worth, "USD", "NOK").withheld is withheld


def test_s503_ac10_both_sides_are_multiplied_exactly() -> None:
    got = compared("95", worth_in="USD")
    assert (got.low, got.middle, got.high) == (D(80), D(100), D(120))
    assert (got.price, got.worth_currency, got.price_currency) == (D(95), "NOK", "NOK")
    assert got.rate_date == DAY
    got = compared("7", worth_in="USD", price_in="SEK")
    assert (got.middle, got.price) == (D(100), D("6.65"))
    assert got.rate_date == DAY - timedelta(days=2), "the older of the two"


def test_s503_ac10_one_currency_needs_no_rate() -> None:
    got = compared("9", worth_in="GBP", price_in="GBP")
    assert (got.middle, got.price, got.worth_currency) == (D(10), D(9), "GBP")
    assert got.rate_date is None


@pytest.mark.parametrize(
    "pair", [("GBP", "NOK"), ("NOK", "GBP"), ("GBP", "USD"), ("USD", "GBP")]
)
def test_s503_ac10_without_a_rate_nothing_changes(pair: tuple[str, str]) -> None:
    got = compared("1", worth_in=pair[0], price_in=pair[1])
    assert (got.middle, got.price) == (D(10), D(1)), "as they were"
    assert (got.worth_currency, got.price_currency) == pair
    assert got.withheld is False, "two currencies cannot be judged"


def test_s503_ac10_the_ambient_decimal_setting_changes_nothing() -> None:
    long = D("123456789012345678.1234567891")
    with localcontext() as ctx:
        ctx.prec = 5
        got = compare_worth(
            (long, long, long),
            "USD",
            D(1),
            "NOK",
            owner_currency="NOK",
            rate_for=lambda c: Rate(long if c == "USD" else D(1), None),
        )
    with localcontext() as ctx:
        ctx.prec = 100
        assert got.middle == long * long
