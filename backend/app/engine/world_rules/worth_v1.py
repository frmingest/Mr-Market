"""Worth rule v1: a low, middle and high worth per share from filed yearly figures.

Pure: numbers in, three numbers or a refusal out. No clock, no database, no float, and no price: Mr
Market's price can never move the worth (S503-AC5). The settings are in `tables/worth_v1.py`.

The discounting is Aladdin's code (`engine/valuation/`), used as it is, with its tests. It accepts gaps, a
losing newest year and a median of zero, so every refusal is made here first (S503 plan, decision 2).
All steps run in one 50-digit context, whatever the caller's is; the answer is rounded once, at the end.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import (
    ROUND_HALF_EVEN,
    Context,
    Decimal,
    DivisionByZero,
    InvalidOperation,
    Overflow,
    localcontext,
)

from app.engine.tables import worth_v1 as t
from app.engine.valuation.dcf import dcf_scenarios
from app.engine.valuation.financials import financials_valuation
from app.engine.valuation.growth import normalised_base, profitable_run_cagr

_CONTEXT = Context(
    prec=50,
    rounding=ROUND_HALF_EVEN,
    traps=[InvalidOperation, DivisionByZero, Overflow],
)
# Clears the 50-digit steps' own rounding dust, so an exact tie is still a tie when it is rounded.
_CLEARED = Context(prec=30, rounding=ROUND_HALF_EVEN)
_ROUNDED = Context(prec=t.SIGNIFICANT_DIGITS, rounding=ROUND_HALF_EVEN)

# (fiscal year, figure); None: that year's figures are not complete.
Year = tuple[int, Decimal | None]


@dataclass(frozen=True)
class Worth:
    low: Decimal
    middle: Decimal
    high: Decimal
    uneven: bool = False  # started from the median year, not the newest


@dataclass(frozen=True)
class NoWorth:
    reason: str


def three_digits(value: Decimal) -> Decimal:
    """16.98 to 17.0, 1234.5 to 1230 (not 1.23E+3)."""
    rounded = _ROUNDED.plus(_CLEARED.plus(value))
    exponent = rounded.adjusted() - t.SIGNIFICANT_DIGITS + 1
    return rounded.quantize(Decimal(1).scaleb(min(exponent, 0)), context=_CONTEXT)


def _latest_years(years: Sequence[Year]) -> list[tuple[int, Decimal]] | NoWorth:
    """The usable years among the latest five, oldest first. The newest must be one, and made a profit."""
    by_year = dict(years)
    if len(by_year) != len(years):
        raise ValueError("a fiscal year is given twice")
    if not by_year:
        return NoWorth("no yearly figures")
    newest = max(by_year)
    window = range(newest - t.WINDOW_YEARS + 1, newest + 1)
    usable = [
        (year, value)
        for year in window
        if (value := by_year.get(year)) is not None and value.is_finite()
    ]
    if not usable or usable[-1][0] != newest:
        return NoWorth("the newest year has no full figures")
    if usable[-1][1] <= 0:
        return NoWorth("the newest year made no profit for its owners")
    if len(usable) < t.MIN_YEARS:
        return NoWorth(
            f"only {len(usable)} of {t.WINDOW_YEARS} years have full figures"
        )
    return usable


def _rounded(low: Decimal, middle: Decimal, high: Decimal, uneven: bool) -> Worth:
    return Worth(three_digits(low), three_digits(middle), three_digits(high), uneven)


def company_worth(
    owner_earnings: Sequence[Year], shares: Decimal | None
) -> Worth | NoWorth:
    """Worth per share of a company that is not a bank or insurer."""
    with localcontext(_CONTEXT):
        years = _latest_years(owner_earnings)
        if isinstance(years, NoWorth):
            return years
        if shares is None or not shares.is_finite() or shares <= 0:
            return NoWorth("no share count")
        normal = normalised_base(
            years,
            window_years=t.WINDOW_YEARS,
            min_years=t.MIN_YEARS,
            dispersion=t.UNEVEN_TIMES,
        )
        if normal is None or normal.base <= 0:
            return NoWorth("the middle of its years is no profit for its owners")
        if normal.volatile:
            start, growth = normal.base, t.LONG_RUN_GROWTH
        else:
            start = normal.latest
            growth = min(profitable_run_cagr(years).rate, t.GROWTH_CAP)
        result = dcf_scenarios(
            base_owner_earnings=start,
            base_growth_rate=growth,
            discount_rate=t.HURDLE_RATE,
            terminal_growth_rate=t.LONG_RUN_GROWTH,
            years=t.YEARS_AHEAD,
            shares_outstanding=shares,
            bull_growth_offset=t.GROWTH_STEP,
            bear_growth_offset=t.GROWTH_STEP,
            fade_to_terminal=True,
        )
        low, middle, high = (
            result.scenario(name).intrinsic_value_per_share
            for name in ("bear", "base", "bull")
        )
        return _rounded(low, middle, high, normal.volatile)


def bank_worth(
    returns: Sequence[Year], book_value_per_share: Decimal | None
) -> Worth | NoWorth:
    """Worth per share of a bank or insurer, from its yearly returns on equity."""
    with localcontext(_CONTEXT):
        years = _latest_years(returns)
        if isinstance(years, NoWorth):
            return years
        book = book_value_per_share
        if book is None or not book.is_finite():
            return NoWorth("its equity per share is not known")
        if book <= 0:
            return NoWorth("no equity above zero")
        rates = [rate for _, rate in years]
        average = sum(rates, Decimal(0)) / len(rates)
        # At this return or less the low worth is zero or below: nothing to compare a price with.
        if _CLEARED.plus(average) <= t.LONG_RUN_GROWTH + t.BANK_RETURN_STEP:
            return NoWorth("its return on equity is too low to judge")
        result = financials_valuation(
            roes=rates,
            book_value_per_share=book,
            cost_of_equity=t.HURDLE_RATE,
            growth_rate=t.LONG_RUN_GROWTH,
            max_roe=t.BANK_RETURN_CAP,
            roe_spread=t.BANK_RETURN_STEP,
        )
        low, middle, high = (
            result.scenario(name).value_per_share for name in ("bear", "base", "bull")
        )
        return _rounded(low, middle, high, uneven=False)
