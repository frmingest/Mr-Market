"""One year's statement lines to the wall lines `wall_v1` reads. Version 1 (S407 plan, decisions 3, 8, 10).

Pure: no clock, no database, no float. Every wall line is given for every year, and None means unknown: a
missing part never becomes zero and never comes from another year. Two currencies never meet in one sum.
Frozen with `tables/filings_v1.py`.
"""

from __future__ import annotations

import calendar
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from fractions import Fraction
from typing import Protocol

from app.engine.tables import filings_v1 as t
from app.engine.world_rules.tagged_lines_v1 import EXACT, STAND_IN

# The stored column is `Numeric(28, 10)`: 18 digits before the point.
_TOO_BIG = Decimal(10) ** 18

WALL_KINDS = (
    "net_debt",
    "ebitda",
    "interest_cover",
    "no_interest_paid",
    "equity",
    "total_assets",
    "bank_or_insurer",
)


class Line(Protocol):
    """A statement line, read now or stored earlier."""

    @property
    def value(self) -> Decimal: ...

    @property
    def currency(self) -> str | None: ...

    @property
    def how(self) -> str: ...


@dataclass(frozen=True)
class WallLine:
    value: Decimal | None  # None: unknown
    currency: str | None = None  # None too for a ratio or a yes or no


UNKNOWN = WallLine(None)


def _fits(value: Decimal) -> bool:
    return value.is_finite() and abs(value) < _TOO_BIG


def _money(line: Line | None) -> Line | None:
    """The line, if it is an amount in a currency."""
    if line is None or not line.currency or not _fits(line.value):
        return None
    return line


def _sum(*parts: tuple[int, Line | None]) -> WallLine:
    """An exact sum of signed amounts. Unknown when a part is missing or in another currency."""
    total = Decimal(0)
    currencies: set[str] = set()
    for sign, part in parts:
        line = _money(part)
        if line is None or line.currency is None:
            return UNKNOWN
        currencies.add(line.currency)
        total = EXACT.add(total, EXACT.multiply(Decimal(sign), line.value))
    if len(currencies) != 1 or not _fits(total):
        return UNKNOWN
    return WallLine(total, currencies.pop())


def _cover(profit: Line | None, interest: Line | None) -> WallLine:
    """Operating profit over interest, rounded down. Unknown when there is no interest to cover."""
    top, bottom = _money(profit), _money(interest)
    if top is None or bottom is None or bottom.value <= 0:
        return UNKNOWN
    if top.currency != bottom.currency:
        return UNKNOWN
    ratio = Fraction(top.value) / Fraction(bottom.value)
    steps = ratio.numerator * 10**t.COVER_DECIMALS // ratio.denominator
    cover = Decimal(steps).scaleb(-t.COVER_DECIMALS, EXACT)
    return WallLine(cover) if _fits(cover) else UNKNOWN


def _interest(expense: Line | None, paid: Line | None) -> Line | None:
    """What the profit has to cover: the tagged expense, else what was paid.

    A stand-in is the interest on borrowings alone. It may be only a part, so the larger of the two counts.
    """
    if expense is None or expense.how != STAND_IN or paid is None:
        return paid if expense is None else expense
    if expense.currency != paid.currency:
        return None
    return max(expense, paid, key=lambda line: line.value)


def _no_interest(expense: Line | None, paid: Line | None) -> WallLine:
    """1 only for a tagged zero expense that no known payment contradicts; 0 when there was interest."""
    known = [line for line in (expense, paid) if line is not None]
    if not all(_fits(line.value) for line in known):
        return UNKNOWN
    zero_tagged = expense is not None and expense.value == 0 and expense.how != STAND_IN
    if any(line.value != 0 for line in known):
        return UNKNOWN if zero_tagged else WallLine(Decimal(0))
    return WallLine(Decimal(1)) if zero_tagged else UNKNOWN


def wall_lines(
    lines: Mapping[str, Line], bank_or_insurer: bool | None
) -> dict[str, WallLine]:
    """All of `WALL_KINDS` for one year of one report."""
    profit, expense = lines.get("operating_profit"), lines.get("interest_expense")
    paid = lines.get("interest_paid")
    return {
        "net_debt": _sum((1, lines.get("borrowings")), (-1, lines.get("cash"))),
        "ebitda": _sum(
            (1, profit),
            (1, lines.get("depreciation_and_impairment")),
            (-1, lines.get("living_stock_gains")),
        ),
        "interest_cover": _cover(profit, _interest(expense, paid)),
        "no_interest_paid": _no_interest(expense, paid),
        "equity": _sum((1, lines.get("total_equity"))),
        "total_assets": _sum((1, lines.get("total_assets"))),
        "bank_or_insurer": UNKNOWN
        if bank_or_insurer is None
        else WallLine(Decimal(int(bank_or_insurer))),
    }


def last_good_day(year_end: date) -> date:
    """The last day a report for this year end may be shown: same day 18 months on, else that month's last."""
    month = year_end.month - 1 + t.MAX_AGE_MONTHS
    year, month = year_end.year + month // 12, month % 12 + 1
    return date(year, month, min(year_end.day, calendar.monthrange(year, month)[1]))


def too_old(year_end: date, today: date) -> bool:
    return today > last_good_day(year_end)
