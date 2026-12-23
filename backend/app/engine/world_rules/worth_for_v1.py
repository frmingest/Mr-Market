"""Filed years in, a dated worth range or one reason out: the entry to worth rule v1 (S503-T2).

Pure. It takes statement lines, splits and the run day, and nothing else: Mr Market's price has no way in
(S503-AC5). The steps are in `owner_earnings_v1`, `share_count_v1`, `bank_return_v1` and `worth_v1`.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Context, Decimal

from app.engine.tables import worth_reasons_v1 as why
from app.engine.tables import worth_v1 as t
from app.engine.world_rules.bank_return_v1 import yearly_return
from app.engine.world_rules.owner_earnings_v1 import amount, owner_earnings
from app.engine.world_rules.share_count_v1 import (
    PrintedLine,
    ShareCount,
    Split,
    holders_part,
    share_count,
)
from app.engine.world_rules.wall_lines_v1 import too_old
from app.engine.world_rules.worth_v1 import NoWorth, Worth, bank_worth, company_worth

_CONTEXT = Context(prec=50)


@dataclass(frozen=True)
class ReportedYear:
    """One year, from the newest report that covers it."""

    year_end: date
    published_on: date  # the day that report came out
    currency: str | None  # None: no clear balance sheet, so no lines
    lines: Mapping[str, PrintedLine]
    bank_or_insurer: bool | None


@dataclass(frozen=True)
class WorthResult:
    """A range in `currency`, or the reason for none."""

    worth: Worth | None
    reason: str | None
    year_end: date | None  # the newest filed year
    currency: str | None = None
    split_factor: Decimal | None = None


def _by_fiscal_year(years: Sequence[ReportedYear]) -> dict[int, ReportedYear | None]:
    """The latest five fiscal years and the one before them. None: two filed years claim it."""
    found: dict[int, ReportedYear | None] = {}
    for year in sorted(years, key=lambda y: y.year_end):
        name = (year.year_end - timedelta(days=t.FISCAL_YEAR_SLACK_DAYS)).year
        found[name] = None if name in found else year
    return {n: y for n, y in found.items() if n >= max(found) - t.WINDOW_YEARS}


def _earnings(year: ReportedYear | None) -> Decimal | None:
    if year is None or year.currency is None:
        return None
    return owner_earnings(year.lines, year.currency)


def _equity(year: ReportedYear | None, currency: str) -> Decimal | None:
    return None if year is None else amount(year.lines, "ordinary_equity", currency)


def _bank_return(filed: Mapping[int, ReportedYear | None], name: int) -> Decimal | None:
    """Closing equity alone only when no year before is stored. One that is stored but unclear leaves the
    return unknown: it may hold a much higher equity."""
    year = filed[name]
    if year is None or year.currency is None:
        return None
    opening = _equity(filed.get(name - 1), year.currency)
    if opening is None and name - 1 in filed:
        return None
    return yearly_return(
        amount(year.lines, "profit_to_ordinary", year.currency),
        closing=_equity(year, year.currency),
        opening=opening,
    )


def _alone(year: ReportedYear) -> bool:
    """A bank's year that is complete by itself, whatever the year before was printed in."""
    return year.currency is not None and None not in (
        amount(year.lines, "profit_to_ordinary", year.currency),
        _equity(year, year.currency),
    )


def _book_value(
    newest: ReportedYear, currency: str, shares: ShareCount | None
) -> Decimal | NoWorth:
    """Equity per share, or per certificate the holders' part of it."""
    equity = _equity(newest, currency)
    if equity is None:
        return NoWorth(why.EQUITY_UNKNOWN)
    if equity <= 0:
        return NoWorth(why.NO_EQUITY)
    if shares is None:
        return NoWorth(why.NO_SHARES)
    part = holders_part(newest.lines, currency, shares)
    if part is None:
        return NoWorth(why.PART_UNKNOWN)
    if part < t.HOLDERS_PART_MIN:
        return NoWorth(why.PART_TOO_SMALL)
    return _CONTEXT.divide(_CONTEXT.multiply(equity, part), shares.count)


def worth_for(
    years: Sequence[ReportedYear], splits: Sequence[Split], run_day: date
) -> WorthResult:
    """The worth range of one company on the run day."""
    if not years:
        return WorthResult(None, why.NO_REPORT, None)
    newest = max(years, key=lambda y: y.year_end)

    def none(reason: str) -> WorthResult:
        return WorthResult(None, reason, newest.year_end)

    if too_old(newest.year_end, run_day):
        return none(why.too_old(newest.year_end))
    if newest.currency is None:
        return none(why.NEWEST_NOT_FULL)
    if newest.bank_or_insurer is None:
        return none(why.CLASS_UNKNOWN)

    filed = _by_fiscal_year(years)
    first = max(filed) - t.WINDOW_YEARS + 1
    window = {n: year for n, year in filed.items() if n >= first}
    figures = [
        (
            n,
            _bank_return(filed, n) if newest.bank_or_insurer else _earnings(year),
        )
        for n, year in window.items()
    ]
    used = {
        year.currency
        for (_, figure), year in zip(figures, window.values(), strict=True)
        if year and (figure is not None or (newest.bank_or_insurer and _alone(year)))
    }
    if len(used) > 1:
        return none(why.TWO_CURRENCIES)

    shares = share_count(
        newest.lines,
        newest.currency,
        year_end=newest.year_end,
        published_on=newest.published_on,
        splits=splits,
        run_day=run_day,
    )
    result: Worth | NoWorth
    if newest.bank_or_insurer:
        book = _book_value(newest, newest.currency, shares)
        # No equity left is said first; anything else missing from the book value, last.
        result = bank_worth(figures, None if isinstance(book, NoWorth) else book)
        if isinstance(book, NoWorth) and (
            book.reason == why.NO_EQUITY
            or (isinstance(result, NoWorth) and result.reason == why.EQUITY_UNKNOWN)
        ):
            result = book
    else:
        result = company_worth(figures, shares.count if shares else None)
    if isinstance(result, NoWorth) or shares is None:
        return none(result.reason if isinstance(result, NoWorth) else why.NO_SHARES)
    return WorthResult(
        result, None, newest.year_end, newest.currency, shares.split_factor
    )
