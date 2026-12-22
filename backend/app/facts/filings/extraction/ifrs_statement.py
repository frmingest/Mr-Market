"""One year of a read report to its statement lines (S407-T2).

Provenance: `_resolve_metric`, `_owners_equity`, `_owner_view_outflow` and `is_bank_balance_sheet` in
Aladdin's `reuse-parts/backend/app/facts/filings/extraction/ixbrl.py`. The tags are in
`engine/tables/ifrs_lines_v1.py`, the borrowings rule in `engine/world_rules/borrowings_v1.py`.

A line is left out when the report does not give it clearly: no tag, two values, another currency, or a
name that hints at something this reader does not understand. Left out means unknown, never zero.
`how` says where a line came from: a tag, a sum of tags, a stand-in, or "none printed".
"""

from __future__ import annotations

import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass, replace
from datetime import date

from app.engine.tables import ifrs_lines_v1 as t
from app.engine.world_rules.borrowings_v1 import (
    STAND_IN,
    Amount,
    TaggedLine,
    YearLines,
    add_lines,
    borrowings,
    none_discontinued,
    none_paid,
)
from app.facts.filings.extraction.ix_document import ReadReport

_OWN = "own:"
_IFRS = "ifrs-full:"
_CURRENCY = re.compile(r"[A-Z]{3}", re.ASCII)


@dataclass(frozen=True)
class StatementLine(Amount):
    currency: str | None  # None for a count of shares


@dataclass(frozen=True)
class Statement:
    year_end: date
    currency: str | None  # of total assets; None: no balance sheet, so no lines
    lines: dict[str, StatementLine]
    bank_or_insurer: bool | None  # None: the balance sheet does not settle it


class _UnclearError(Exception):
    """The report tags this line, but not in a way that can be used."""


class _Year:
    """Looks lines up for one year. A tagged but unusable line raises, so no weaker tag can replace it."""

    def __init__(self, year: YearLines) -> None:
        self.year = year

    def find(
        self, name: str, *, instant: bool = False, unit: str | None = None
    ) -> TaggedLine | None:
        if name in self.year.unclear_ifrs:
            raise _UnclearError
        for line in self.year.lines:
            if line.name == name and not line.own:
                if (line.unit, line.instant) != (unit or self.year.currency, instant):
                    raise _UnclearError
                return line
        return None

    def find_all(self, names: Sequence[str]) -> list[TaggedLine]:
        return [line for name in names if (line := self.find(name)) is not None]

    def own(self, pattern: re.Pattern[str]) -> list[TaggedLine]:
        """The company's own yearly lines of this name."""
        if any(pattern.search(name) for name in self.year.unclear_own):
            raise _UnclearError
        found = [
            line
            for line in self.year.lines
            if line.own and not line.instant and pattern.search(line.name)
        ]
        if any(line.unit != self.year.currency for line in found):
            raise _UnclearError
        return [line for line in found if line.value != 0]

    def has_hybrid(self) -> bool:
        other = self.find(t.OTHER_EQUITY, instant=True)
        return (other is not None and other.value != 0) or self.year.sounds(
            t.SOUNDS_LIKE_HYBRID
        )


def _size(line: TaggedLine) -> TaggedLine:
    """An outflow or a cost as a plain amount: reports print these with either sign."""
    return replace(line, value=abs(line.value))


def _one(line: TaggedLine | None, how: str | None = None) -> Amount | None:
    if line is None:
        return None
    amount = add_lines([line])
    return amount if how is None else replace(amount, how=how)


def _some(lines: Sequence[TaggedLine]) -> Amount | None:
    return add_lines(lines) if lines else None


def _not_negative(line: TaggedLine | None) -> TaggedLine | None:
    if line is not None and line.value < 0:
        raise _UnclearError
    return line


# ---- one function a line -------------------------------------------------------------
def _wear(y: _Year) -> Amount | None:
    """Depreciation, amortisation and impairment. A stand-in may miss a part, so EBITDA is too low, not
    too high."""
    combined = _not_negative(y.find(t.WEAR_WITH_IMPAIRMENT))
    if combined is not None:
        return _one(combined)
    impairment = y.find(t.IMPAIRMENT)  # a reversal is negative and stays so
    more = [] if impairment is None else [impairment]
    wear = y.find(t.WEAR)
    if wear is not None:
        return add_lines([_size(wear), *more])
    parts = [_size(line) for line in y.find_all(t.WEAR_PARTS)]
    if len(parts) == len(t.WEAR_PARTS):
        return add_lines([*parts, *more])
    added_back = _not_negative(y.find(t.WEAR_WITH_IMPAIRMENT_ADDED_BACK))
    if added_back is not None:
        return _one(added_back, STAND_IN)
    added_back = y.find(t.WEAR_ADDED_BACK)
    if added_back is not None:
        parts = [_size(added_back)]
    return replace(add_lines([*parts, *more]), how=STAND_IN) if parts else None


def _interest_expense(y: _Year) -> Amount | None:
    expense = y.find(t.INTEREST_EXPENSE)
    if expense is not None:
        return _one(_size(expense))
    on_debt = y.find(t.INTEREST_ON_BORROWINGS)
    return None if on_debt is None else _one(_size(on_debt), STAND_IN)


def _interest_paid(y: _Year) -> Amount | None:
    return _some([_size(line) for line in y.find_all(t.INTEREST_PAID)])


def _less(whole: TaggedLine, part: TaggedLine) -> Amount:
    return add_lines([whole, replace(part, value=-part.value)])


def _profit_to_ordinary(y: _Year) -> Amount | None:
    ordinary = y.find(t.PROFIT_TO_ORDINARY)
    if ordinary is not None:
        return _one(ordinary)
    if y.has_hybrid():
        return (
            None  # its holders are paid out of this profit, and no line says how much
        )
    owners = y.find(t.PROFIT_TO_OWNERS)
    if owners is not None:
        return _one(owners)
    profit, others = y.find(t.PROFIT), y.find(t.PROFIT_TO_OTHERS)
    if profit is None:
        return None
    if others is not None:
        return _less(profit, others)
    share = y.find(t.EQUITY_OF_OTHERS, instant=True)
    return _one(profit) if share is None or share.value == 0 else None


def _ordinary_equity(y: _Year) -> Amount | None:
    if y.has_hybrid():
        return None
    owners = y.find(t.EQUITY_OF_OWNERS, instant=True)
    if owners is not None:
        return _one(owners)
    equity = y.find(t.EQUITY, instant=True)
    others = y.find(t.EQUITY_OF_OTHERS, instant=True)
    if equity is None:
        return None
    if others is not None:
        return _less(equity, others)
    share = y.find(t.PROFIT_TO_OTHERS)
    return _one(equity) if share is None or share.value == 0 else None


def _discontinued(y: _Year) -> Amount | None:
    return _one(y.find(t.PROFIT_DISCONTINUED)) or none_discontinued(y.year)


def _spending(y: _Year) -> Amount | None:
    if y.own(t.SPENDING_OWN):
        return None
    combined = y.find(t.SPENDING_COMBINED)
    if combined is not None:
        return _one(_size(combined))
    main = y.find_all(t.SPENDING_MAIN)
    more = y.find_all(t.SPENDING_MORE)
    return add_lines([_size(line) for line in (*main, *more)]) if main else None


def _payments(
    y: _Year, tag: str | None, own: re.Pattern[str], sounds_like: re.Pattern[str]
) -> Amount | None:
    tagged = y.find(tag) if tag else None
    named = y.own(own)
    if tagged is not None:
        return None if named else _one(_size(tagged))
    if named:
        return add_lines([_size(line) for line in named])
    return none_paid(y.year, sounds_like)


def _lease_payments(y: _Year) -> Amount | None:
    return _payments(y, t.LEASE_PAYMENTS, t.LEASE_PAYMENT_OWN, t.SOUNDS_LIKE_LEASE)


def _decommissioning(y: _Year) -> Amount | None:
    return _payments(
        y, None, t.DECOMMISSIONING_PAYMENT_OWN, t.SOUNDS_LIKE_DECOMMISSIONING
    )


def _shares(y: _Year) -> Amount | None:
    outstanding = y.find(t.SHARES_OUTSTANDING, instant=True, unit="shares")
    if outstanding is not None:
        return _one(_not_negative(outstanding))
    for name in t.SHARES_ISSUED:
        issued = y.find(name, instant=True, unit="shares")
        if issued is not None:
            return _one(_not_negative(issued), STAND_IN)
    return None


def _basic_eps(y: _Year) -> Amount | None:
    for name in t.BASIC_EPS:
        line = y.find(name, unit=f"{y.year.currency}/shares")
        if line is not None:
            return _one(line)
    return None


def _closing(name: str) -> Callable[[_Year], Amount | None]:
    return lambda y: _one(_not_negative(y.find(name, instant=True)))


_LINES: dict[str, Callable[[_Year], Amount | None]] = {
    "operating_profit": lambda y: _one(y.find(t.OPERATING_PROFIT)),
    "depreciation_and_impairment": _wear,
    "living_stock_gains": lambda y: _one(y.find(t.LIVING_STOCK_GAINS)),
    "interest_expense": _interest_expense,
    "interest_paid": _interest_paid,
    "profit_to_ordinary": _profit_to_ordinary,
    "discontinued_profit": _discontinued,
    "total_equity": lambda y: _one(y.find(t.EQUITY, instant=True)),
    "ordinary_equity": _ordinary_equity,
    "total_assets": _closing(t.ASSETS),
    "cash": _closing(t.CASH),
    "capital_spending": _spending,
    "lease_payments": _lease_payments,
    "decommissioning_payments": _decommissioning,
    "shares": _shares,
    "basic_eps": _basic_eps,
}


# ---- the whole year --------------------------------------------------------------------
def _bank_or_insurer(year: YearLines) -> bool | None:
    """Customer deposits and customer loans, or insurance contracts owed, on the balance sheet (S407-AC3)."""
    held = {x.name for x in year.lines if x.instant and not x.own and x.value != 0}
    deposits, loans = held & t.CUSTOMER_DEPOSITS, held & t.CUSTOMER_LOANS
    if (deposits and loans) or held & t.INSURANCE_LIABILITIES:
        return True
    hints = t.CUSTOMER_DEPOSITS | t.CUSTOMER_LOANS | t.INSURANCE_LIABILITIES
    own = {x.name for x in year.lines if x.instant and x.own and x.value != 0}
    if deposits or loans or year.unclear_ifrs & hints:
        return None
    if any(t.SOUNDS_LIKE_BANK_OR_INSURER.search(n) for n in own | year.unclear_own):
        return None
    return False


def _year_lines(report: ReadReport, year_end: date, currency: str) -> YearLines:
    unclear = report.unclear(year_end)
    return YearLines(
        lines=tuple(
            TaggedLine(
                name=fact.concept.partition(":")[2],
                own=fact.concept.startswith(_OWN),
                value=fact.value,
                unit=fact.unit,
                decimals=fact.decimals,
                instant=fact.instant,
            )
            for fact in report.in_print_order(year_end)
        ),
        currency=currency,
        unclear_ifrs=frozenset(
            c.removeprefix(_IFRS) for c in unclear if c.startswith(_IFRS)
        ),
        unclear_own=frozenset(
            c.removeprefix(_OWN) for c in unclear if c.startswith(_OWN)
        ),
    )


def read_statement(report: ReadReport, year_end: date) -> Statement:
    """Every statement line the report gives clearly for this year. The currency is that of total assets."""
    assets = report.fact(_IFRS + t.ASSETS, year_end)
    if assets is None or not assets.instant or not _CURRENCY.fullmatch(assets.unit):
        return Statement(year_end, None, {}, None)
    currency = assets.unit
    year = _year_lines(report, year_end, currency)
    found: dict[str, Amount | None] = {}
    for name, rule in _LINES.items():
        try:
            found[name] = rule(_Year(year))
        except _UnclearError:
            continue
    bank = _bank_or_insurer(year)
    if bank is False:  # a bank lives on borrowed money: its debt says nothing
        found["borrowings"] = borrowings(year)
    return Statement(
        year_end=year_end,
        currency=currency,
        lines={
            name: StatementLine(
                amount.value,
                amount.decimals,
                amount.how,
                None if name == "shares" else currency,
            )
            for name, amount in found.items()
            if amount is not None
        },
        bank_or_insurer=bank,
    )
