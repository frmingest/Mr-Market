"""S503-T1: the worth rule. Made-up company PIP only (D-009).

Expected values come from the spec, and again from a second route written here: year-by-year sums of
exact fractions, sharing no code with `app/engine/valuation`.
"""

from __future__ import annotations

import inspect
import random
from decimal import ROUND_HALF_EVEN, Context, Decimal, localcontext
from fractions import Fraction as F

import pytest

from app.engine.tables import worth_v1 as t
from app.engine.world_rules.bank_return_v1 import yearly_return
from app.engine.world_rules.worth_v1 import (
    NoWorth,
    Worth,
    bank_worth,
    company_worth,
    three_digits,
)

D = Decimal
M = 1_000_000
SHARES = D(10 * M)


def _years(*millions: str | None, newest: int = 2025) -> list[tuple[int, D | None]]:
    first = newest - len(millions) + 1
    return [
        (first + i, None if m is None else D(m) * M) for i, m in enumerate(millions)
    ]


def _shown(worth: Worth | NoWorth) -> tuple[str, str, str]:
    assert isinstance(worth, Worth), worth
    return str(worth.low), str(worth.middle), str(worth.high)


# ---- the second route -------------------------------------------------------------
def _root(value: F, n: int) -> F:
    """The n-th root to 40 decimals, by halving."""
    low, high = F(0), max(value, F(1))
    for _ in range(170):
        mid = (low + high) / 2
        low, high = (mid, high) if mid**n <= value else (low, mid)
    return low


def _value(start: F, growth: F, shares: F) -> F:
    """Ten yearly payments, growth stepping evenly to 2.5%, then 2.5% for ever, at 10% a year."""
    total, payment, discount = F(0), start, F(1)
    for year in range(1, 11):
        rate = growth + (F(25, 1000) - growth) * F(year - 1, 9)
        payment *= 1 + rate
        discount *= F(110, 100)
        total += payment / discount
    after = payment * F(1025, 1000) / F(75, 1000)
    return (total + after / discount) / shares


def _second_route(values: list[F], shares: F) -> list[F]:
    ordered = sorted(values)
    half = len(ordered) // 2
    median = (
        ordered[half] if len(ordered) % 2 else sum(ordered[half - 1 : half + 1]) / 2
    )
    if any(v > 2 * median or 2 * v < median for v in values):
        start, growth = median, F(25, 1000)
    else:
        start = values[-1]
        growth = min(_root(values[-1] / values[0], len(values) - 1) - 1, F(1, 10))
    return [_value(start, growth + F(step, 100), shares) for step in (-3, 0, 3)]


def _digits(value: F) -> D:
    exact = Context(prec=60).divide(D(value.numerator), D(value.denominator))
    return Context(prec=3, rounding=ROUND_HALF_EVEN).plus(exact)


# ---- S503-AC1, AC2 ----------------------------------------------------------------
@pytest.mark.parametrize(
    ("millions", "want"),
    [
        pytest.param(
            ("10", "10.4", "10.8", "11.2", "11.7"),
            ("15.0", "17.0", "19.2"),
            id="steady",
        ),
    ],
)
def test_s503_ac1_steady(millions, want):
    worth = company_worth(_years(*millions), SHARES)
    assert _shown(worth) == want
    second = _second_route([F(m) * M for m in millions], F(10 * M))
    assert [worth.low, worth.middle, worth.high] == [_digits(v) for v in second]


@pytest.mark.parametrize(
    ("millions", "want"),
    [
        pytest.param(("10", "30", "12.1"), ("14.6", "16.5", "18.7"), id="uneven"),
        pytest.param(("10", "13", "16"), ("26.2", "29.6", "33.3"), id="capped"),
        pytest.param(("12", "11", "10"), ("7.54", "8.57", "9.72"), id="falling"),
    ],
)
def test_s503_ac2_uneven_capped_falling(millions, want):
    worth = company_worth(_years(*millions), SHARES)
    assert _shown(worth) == want
    second = _second_route([F(m) * M for m in millions], F(10 * M))
    assert [worth.low, worth.middle, worth.high] == [_digits(v) for v in second]


def test_s503_ac2_two_routes_agree_on_many_made_up_companies():
    rng = random.Random(503)
    for _ in range(60):
        cents = [rng.randint(100, 5_000) for _ in range(rng.randint(3, 5))]
        shares = rng.randint(1, 900) * 100_000
        years = [(2020 + i, D(c) * 10_000) for i, c in enumerate(cents)]
        worth = company_worth(years, D(shares))
        second = _second_route([F(c * 10_000) for c in cents], F(shares))
        assert [worth.low, worth.middle, worth.high] == [_digits(v) for v in second]


def test_s503_ac2_exactly_twice_or_half_the_median_is_still_even():
    even = company_worth(_years("10", "20", "10"), SHARES)  # newest 10, no growth
    assert even.uneven is False
    assert company_worth(_years("10", "20.01", "10"), SHARES).uneven is True
    assert company_worth(_years("5", "10", "10"), SHARES).uneven is False
    assert company_worth(_years("4.99", "10", "10"), SHARES).uneven is True


def test_s503_ac2_an_old_loss_makes_the_years_uneven():
    worth = company_worth(_years("-5", "10", "11"), SHARES)
    assert worth.uneven is True
    assert worth.middle == _digits(_value(F(10 * M), F(25, 1000), F(10 * M)))


def test_s503_ac1_only_the_latest_five_fiscal_years_count():
    five = _years("10", "10.4", "10.8", "11.2", "11.7")
    assert company_worth([(2019, D(5 * M)), *five], SHARES) == company_worth(
        five, SHARES
    )
    gap = [(2015, D(M)), (2016, D(M)), (2025, D(M))]
    assert isinstance(company_worth(gap, SHARES), NoWorth)


def test_s503_ac1_a_gap_year_does_not_shorten_the_growth_span():
    years = [(2021, D(10 * M)), (2023, D(11 * M)), (2025, D(12 * M)), (2024, None)]
    growth = _root(F(12, 10), 4) - 1
    assert company_worth(years, SHARES).middle == _digits(
        _value(F(12 * M), growth, F(10 * M))
    )


def test_s503_ac1_the_answer_does_not_depend_on_order_or_ambient_precision():
    years = _years("10", "10.4", "10.8", "11.2", "11.7")
    want = company_worth(years, SHARES)
    with localcontext(Context(prec=2)):
        assert company_worth(years[::-1], SHARES) == want


# ---- refusals the rule itself makes (S503-AC4's numbers) -----------------------------
@pytest.mark.parametrize(
    "years",
    [
        pytest.param([], id="nothing"),
        pytest.param(_years("10", "11"), id="two years"),
        pytest.param(_years(None, None, "9", "10", "11")[:4], id="two usable"),
        pytest.param(_years("10", "11", "12", None), id="newest unusable"),
        pytest.param(_years("10", "11", "-1"), id="newest a loss"),
        pytest.param(_years("10", "11", "0"), id="newest zero"),
        pytest.param(_years("-3", "-2", "0.1"), id="median a loss"),
        pytest.param(_years("-3", "0", "0.1"), id="median zero"),
    ],
)
def test_s503_ac4_the_rule_refuses_thin_or_losing_years(years):
    assert isinstance(company_worth(years, SHARES), NoWorth)


@pytest.mark.parametrize("shares", [None, D(0), D(-1), D("NaN"), D("Infinity")])
def test_s503_ac4_no_share_count_no_worth(shares):
    assert isinstance(company_worth(_years("10", "11", "12"), shares), NoWorth)


def test_s503_ac4_a_year_given_twice_is_a_mistake_in_the_caller():
    with pytest.raises(ValueError):
        company_worth([(2025, D(1)), (2025, D(2))], SHARES)


# ---- S503-AC3: banks -------------------------------------------------------------------
def _returns(*rates: str | None) -> list[tuple[int, D | None]]:
    return [
        (2025 - len(rates) + 1 + i, None if r is None else D(r))
        for i, r in enumerate(rates)
    ]


def test_s503_ac3_bank():
    worth = bank_worth(_returns("0.12", "0.12", "0.12"), D(100))
    assert _shown(worth) == ("100", "127", "153")
    for got, rate in zip(
        (worth.low, worth.middle, worth.high), (10, 12, 14), strict=True
    ):
        assert got == _digits(F(100) * (F(rate, 100) - F(25, 1000)) / F(75, 1000))


def test_s503_ac3_bank_return_is_capped_at_twenty_percent():
    capped = bank_worth(_returns("0.3", "0.3", "0.3"), D(100))
    assert _shown(capped) == ("207", "233", "260")
    assert bank_worth(_returns("0.3", "0.3", "0.3"), D(100)) == bank_worth(
        _returns("0.2", "0.2", "0.2"), D(100)
    )


def test_s503_ac3_bank_averages_the_latest_five():
    six = bank_worth(_returns("0.5", "0.10", "0.11", "0.12", "0.13", "0.14"), D(100))
    assert six == bank_worth(_returns("0.12", "0.12", "0.12"), D(100))


@pytest.mark.parametrize(
    ("returns", "book"),
    [
        pytest.param(("0.045",) * 3, D(100), id="low worth would be zero"),
        pytest.param(("0.02",) * 3, D(100), id="under long-run growth"),
        pytest.param(("0.12", "0.12"), D(100), id="two years"),
        pytest.param(("0.12", "0.12", "0.12", None), D(100), id="newest unusable"),
        pytest.param(("0.12", "0.12", "0.12", "-0.01"), D(100), id="newest a loss"),
        pytest.param(("0.12",) * 3, D(0), id="no equity"),
        pytest.param(("0.12",) * 3, D(-5), id="equity below zero"),
        pytest.param(("0.12",) * 3, None, id="equity unknown"),
    ],
)
def test_s503_ac4_no_bank_worth(returns, book):
    assert isinstance(bank_worth(_returns(*returns), book), NoWorth)


def test_s503_ac3_just_over_the_floor_has_a_worth():
    worth = bank_worth(_returns(*("0.0451",) * 3), D(100))
    assert isinstance(worth, Worth) and worth.low > 0


def test_s503_ac3_a_return_uses_the_mean_of_opening_and_closing_equity():
    assert yearly_return(D(12), closing=D(110), opening=D(90)) == D("0.12")
    assert yearly_return(D(12), closing=D(100), opening=None) == D("0.12")
    assert yearly_return(D(-12), closing=D(100), opening=None) == D("-0.12")
    for closing, opening in (
        (D(0), None),
        (D(-10), D(50)),
        (D(10), D(-5)),
        (D(10), D(0)),
    ):
        assert yearly_return(D(12), closing=closing, opening=opening) is None
    assert yearly_return(None, closing=D(100), opening=None) is None
    assert yearly_return(D(12), closing=None, opening=D(100)) is None


@pytest.mark.parametrize("odd", ["NaN", "Infinity", "-Infinity"])
def test_s503_ac4_a_figure_that_is_not_a_number_is_unknown(odd):
    bad = D(odd)
    assert isinstance(
        company_worth([(2023, D(9)), (2024, D(9)), (2025, bad)], SHARES), NoWorth
    )
    assert isinstance(
        company_worth([(2023, bad), (2024, D(9)), (2025, D(9))], SHARES), NoWorth
    )
    assert isinstance(bank_worth(_returns("0.12", odd, "0.12"), D(100)), NoWorth)
    assert isinstance(bank_worth(_returns(*("0.12",) * 3), bad), NoWorth)
    assert yearly_return(bad, closing=D(100), opening=None) is None
    assert yearly_return(D(12), closing=bad, opening=None) is None
    assert yearly_return(D(12), closing=D(100), opening=bad) is None


def test_s503_ac4_a_bank_averaging_exactly_the_floor_has_no_worth():
    # 25, 23, 46 and 32 over 700 average exactly 4.5%, though no single one of them ends in decimals.
    returns = [
        (2022 + i, yearly_return(D(profit), closing=D(700), opening=None))
        for i, profit in enumerate((25, 23, 46, 32))
    ]
    assert isinstance(bank_worth(returns, D(100)), NoWorth)


def test_s503_ac4_unknown_equity_is_not_called_zero():
    good = _returns("0.12", "0.12", "0.12")
    unknown, none_left = bank_worth(good, None), bank_worth(good, D(0))
    assert isinstance(unknown, NoWorth) and isinstance(none_left, NoWorth)
    assert unknown.reason != none_left.reason


# ---- S503-AC5: price has no way in ---------------------------------------------------------
def test_s503_ac5_rule_takes_no_price():
    for rule in (company_worth, bank_worth, yearly_return):
        assert not [p for p in inspect.signature(rule).parameters if "price" in p]


def test_s503_ac1_an_exact_tie_rounds_to_the_even_digit():
    worth = company_worth(_years("1", "100", "39"), D(65_600_000))
    assert str(worth.middle) == "8.12"  # exactly 8.125
    assert _value(F(39 * M), F(25, 1000), F(65_600_000)) == F(8125, 1000)
    assert (
        str(bank_worth(_returns(*("0.046",) * 3), D("1537.5")).high) == "840"
    )  # 840.5


# ---- rounding ----------------------------------------------------------------------------------
@pytest.mark.parametrize(
    ("value", "want"),
    [
        ("16.98", "17.0"),
        ("1234.5", "1230"),
        ("0.012345", "0.0123"),
        ("26.25", "26.2"),
        ("26.35", "26.4"),
        ("999.6", "1000"),
        ("5", "5.00"),
    ],
)
def test_s503_ac1_three_significant_digits(value, want):
    assert str(three_digits(D(value))) == want


def test_s503_ac1_the_settings_are_the_specs():
    assert (t.HURDLE_RATE, t.LONG_RUN_GROWTH, t.GROWTH_CAP) == (
        D("0.10"),
        D("0.025"),
        D("0.10"),
    )
    assert (t.YEARS_AHEAD, t.WINDOW_YEARS, t.MIN_YEARS) == (10, 5, 3)
