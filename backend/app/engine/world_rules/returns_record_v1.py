"""The returns record and the raven's rule, version 1 (S112-T1, plan decisions 1, 2, 3, 5 and 6).

Pure: filed statement lines and a day in; a tier or one reason out. No clock, no database, no float, no
price. Its numbers are in `tables/returns_record_v1.py`; the hurdle is `worth_v1`'s own.

A year's return is P (operating profit without value gains on living stock) less tax at that year's own
rate T / B, over the money in the business at year end (all equity plus borrowings less cash). It is never
divided or rounded: with M the hurdle times that money, a year is not good when P < M, whatever the tax;
else, with B above zero, it is good when P * (B - T) >= M * B. A refund counts as no tax.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Context, Decimal

from app.engine.instrument_types import INSTRUMENT_TYPES, STOCK
from app.engine.sectors import is_financial_sector
from app.engine.tables import returns_record_v1 as t
from app.engine.tables.worth_v1 import HURDLE_RATE as HURDLE
from app.engine.world_rules.owner_earnings_v1 import amount
from app.engine.world_rules.wall_lines_v1 import too_old
from app.engine.world_rules.worth_for_v1 import ReportedYear
from app.facts.market.oslo_clock import oslo_time

_EXACT = Context(prec=100)
# "fund" is the marketplace's word for one it followed (`company_search.KINDS`).
_FUNDS = frozenset(INSTRUMENT_TYPES) - {STOCK} | {"fund"}
_FIGURES = (
    "operating_profit",
    "living_stock_gains",
    "total_equity",
    "borrowings",
    "cash",
)


@dataclass(frozen=True)
class ReturnsRecord:
    """A tier with its count, or a reason and no numbers. Unknown is never zero."""

    tier: str
    good_years: int | None
    years: int | None
    hurdle: Decimal | None
    reason: str | None
    year_end: date | None  # the newest filed year


@dataclass(frozen=True)
class _Year:
    operating: Decimal  # P
    money: Decimal  # equity plus borrowings less cash
    before_tax: Decimal | None  # B
    tax: Decimal | None  # T


def oslo_day(at: datetime) -> date:
    """The Oslo date of a stored time. One without a zone is UTC."""
    return oslo_time(at.replace(tzinfo=at.tzinfo or UTC)).date()


def report_is_new(published_on: date, today: date) -> bool:
    """Both Oslo days. Published today or up to 30 days ago; never a day still to come."""
    return 0 <= (today - published_on).days <= t.NEW_FOR_DAYS


def tier_of(good_years: int) -> str:
    if good_years >= t.STRONG_FROM:
        return t.STRONG
    return t.MIXED if good_years >= t.MIXED_FROM else t.THIN


def fiscal_years(years: Sequence[ReportedYear]) -> dict[int, ReportedYear | None]:
    """Each filed year by its fiscal name. None: two filed years claim it."""
    found: dict[int, ReportedYear | None] = {}
    for year in sorted(years, key=lambda y: y.year_end):
        name = (year.year_end - timedelta(days=t.FISCAL_YEAR_SLACK_DAYS)).year
        found[name] = None if name in found else year
    return found


def _figures(year: ReportedYear) -> _Year | None:
    """None when one of the five figures the return needs is not there."""
    currency = year.currency
    if currency is None:
        return None
    profit, gains, equity, debt, cash = (
        amount(year.lines, name, currency) for name in _FIGURES
    )
    if (
        profit is None
        or gains is None
        or equity is None
        or debt is None
        or cash is None
    ):
        return None
    return _Year(
        operating=_EXACT.subtract(profit, gains),
        money=_EXACT.subtract(_EXACT.add(equity, debt), cash),
        before_tax=amount(year.lines, "profit_before_tax", currency),
        tax=amount(year.lines, "income_tax", currency),
    )


def _good(year: _Year) -> bool | None:
    """None: the tax is unclear and could decide it."""
    needed = _EXACT.multiply(HURDLE, year.money)  # M
    if year.operating < needed:
        return False
    before, tax = year.before_tax, year.tax
    if before is None or tax is None or before <= 0:
        return None
    kept = _EXACT.subtract(before, max(tax, Decimal(0)))
    return _EXACT.multiply(year.operating, kept) >= _EXACT.multiply(needed, before)


def returns_record(
    years: Sequence[ReportedYear],
    *,
    instrument_type: str | None,
    sector: str | None,
    today: date,
) -> ReturnsRecord:
    """One company's record. The reasons are tried in the order of `t.REASONS`."""
    newest = max(years, key=lambda y: y.year_end, default=None)

    def none(reason: str) -> ReturnsRecord:
        tier = t.NOT_APPLICABLE if reason in t.NEVER_APPLIES else t.UNKNOWN
        year_end = newest.year_end if newest else None
        return ReturnsRecord(tier, None, None, None, reason, year_end)

    if instrument_type in _FUNDS:
        return none(t.FUND)
    if newest is None:
        return none(t.NO_REPORT)
    if too_old(newest.year_end, today):
        return none(t.TOO_OLD)
    if newest.currency is None:
        return none(t.NEWEST_UNCLEAR)
    if newest.bank_or_insurer is None:
        return none(t.CLASS_UNKNOWN)
    if newest.bank_or_insurer or is_financial_sector(sector):
        return none(t.BANK)

    filed = fiscal_years(years)
    if len(filed) < t.WINDOW_YEARS:
        return none(t.TOO_FEW_YEARS)
    last = max(filed)
    window = [
        year
        for name in range(last - t.WINDOW_YEARS + 1, last + 1)
        if (year := filed.get(name)) is not None
    ]
    if len(window) < t.WINDOW_YEARS:
        return none(t.YEAR_MISSING_OR_TWICE)
    if len({y.currency for y in window if y.currency is not None}) > 1:
        return none(t.TWO_CURRENCIES)
    figures = [f for year in window if (f := _figures(year)) is not None]
    if len(figures) < len(window):
        return none(t.FIGURE_MISSING)
    if any(f.money <= 0 for f in figures):
        return none(t.NO_MONEY)
    judged = [_good(f) for f in figures]
    if None in judged:
        return none(t.TAX_UNCLEAR)
    good = sum(1 for g in judged if g)
    return ReturnsRecord(
        tier_of(good), good, len(window), HURDLE, None, newest.year_end
    )
