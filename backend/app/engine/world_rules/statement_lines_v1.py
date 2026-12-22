"""One year of tagged lines to its statement lines, and bank or insurer. Version 1 (S407 plan, decisions 5 to 9).

Provenance: `_resolve_metric`, `_owners_equity`, `_owner_view_outflow` and `is_bank_balance_sheet` in
Aladdin's `reuse-parts/backend/app/facts/filings/extraction/ixbrl.py`. The tags are in
`tables/ifrs_lines_v1.py`.

Pure. A line is left out when the report does not give it clearly: no tag, two values, another currency, or
a name that hints at something these rules do not understand. Left out means unknown, never zero. `how`
says where a line came from: a tag, a sum of tags, a stand-in, or "none printed", which is a proven zero.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Sequence
from dataclasses import replace

from app.engine.tables import ifrs_lines_v1 as t
from app.engine.world_rules.borrowings_v1 import (
    borrowings,
    holds_no_debt,
    is_borrowing,
    owed,
)
from app.engine.world_rules.tagged_lines_v1 import (
    NOTHING,
    STAND_IN,
    Amount,
    TaggedLine,
    YearLines,
    add_lines,
    agree,
)

_MORE_THAN_INTEREST = re.compile(r"Principal|Includ|Incl|And")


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

    def unplaced(self, sounds_like: re.Pattern[str], placed: re.Pattern[str]) -> bool:
        """An own cash line that sounds like this payment, but is not one this reader can place."""
        names = [
            x.name for x in self.year.lines if x.own and not x.instant and x.value != 0
        ]
        return any(
            sounds_like.search(n)
            and t.SOUNDS_LIKE_A_PAYMENT.search(n)
            and not placed.search(n)
            and not ("Interest" in n and not _MORE_THAN_INTEREST.search(n))
            for n in (*names, *self.year.unclear_own)
        )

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
    # An expense that is tagged but unclear raises here, so a smaller payment cannot pass for it.
    _interest_expense(y)
    if y.own(t.OWN_INTEREST_PAID):
        return None  # more of it than the IFRS lines say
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


def _none_in_profit(y: _Year, sounds_like: re.Pattern[str]) -> Amount | None:
    """Zero for a profit line nobody printed, given an income statement and no hint of one. Else None."""
    profit = y.find(t.PROFIT)
    if profit is None or y.find(t.PROFIT_BEFORE_TAX) is None:
        return None
    return None if y.year.sounds(sounds_like) else NOTHING


def _discontinued(y: _Year) -> Amount | None:
    printed = y.find(t.PROFIT_DISCONTINUED)
    if printed is not None:
        return _one(printed)
    profit, going_on = y.find(t.PROFIT), y.find(t.PROFIT_CONTINUING)
    if (
        profit
        and going_on
        and not agree(going_on.value, profit.value, (going_on, profit))
    ):
        return None
    return _none_in_profit(y, t.SOUNDS_LIKE_DISCONTINUED)


def _living_stock(y: _Year) -> Amount | None:
    if y.own(t.OWN_LIVING_STOCK_GAIN):
        return None
    printed = y.find(t.LIVING_STOCK_GAINS)
    if printed is not None:
        return _one(printed)
    return _none_in_profit(y, t.SOUNDS_LIKE_LIVING_STOCK)


def _investing(year: YearLines) -> list[TaggedLine] | None:
    """The lines printed between the operating and the investing total of the cash flow statement."""
    flows = [x for x in year.lines if not x.instant]
    ends = [
        next((i for i, x in enumerate(flows) if x.name == name and not x.own), None)
        for name in t.CASH_FLOW_TOTALS[:2]
    ]
    first, last = ends
    if first is None or last is None or last < first:
        return None
    return flows[first + 1 : last]


def _may_be_spending(name: str) -> bool:
    if t.MONEY_IN.search(name):
        return False
    return bool(t.BOUGHT_THING.search(name)) or not t.FINANCIAL_THING.search(name)


def _spending(y: _Year) -> Amount | None:
    """What was paid for assets that make the profit. One own line that may be more of it: unknown."""
    section = _investing(y.year)
    if section is None or y.find_all(t.SPENDING_UNCLEAR):
        return None
    own = {x.name for x in section if x.own and x.value != 0}
    own |= {
        name
        for name in (
            *(x.name for x in y.year.lines if x.own and not x.instant and x.value != 0),
            *y.year.unclear_own,
        )
        if t.OWN_INVESTING.search(name)
    }
    if any(
        _may_be_spending(n) and not t.DECOMMISSIONING_PAYMENT_OWN.search(n) for n in own
    ):
        return None
    combined = y.find(t.SPENDING_COMBINED)
    if combined is not None:
        parts = [combined, *y.find_all(t.SPENDING_ON_TOP)]
    else:
        main = y.find_all(t.SPENDING_MAIN)
        parts = [*main, *y.find_all(t.SPENDING_MORE)] if main else []
    if not parts or parts[0] not in section:
        return None  # printed somewhere else first, so this is not the whole statement
    return add_lines([_size(line) for line in parts])


def _none_paid(y: _Year, sounds_like: re.Pattern[str]) -> Amount | None:
    """Zero for a payment no line names, given a full cash flow statement and a balance sheet that adds up,
    whose every own line can be placed, and where nothing sounds like such a debt. Reports must tag each
    line of both statements, so silence there is an answer. Else None."""
    if len(y.find_all(t.CASH_FLOW_TOTALS)) < len(t.CASH_FLOW_TOTALS):
        return None
    sections = owed(y.year)
    if sections is None or y.year.sounds(sounds_like):
        return None
    own = [x for section in sections for x in section if x.own and x.value != 0]
    return NOTHING if all(is_borrowing(x) or holds_no_debt(x) for x in own) else None


def _payments(
    y: _Year, tag: str | None, own: re.Pattern[str], sounds_like: re.Pattern[str]
) -> Amount | None:
    tagged = y.find(tag) if tag else None
    named = y.own(own)
    if y.unplaced(sounds_like, own) or (tagged is not None and named):
        return None
    if tagged is not None:
        return _one(_size(tagged))
    if named:
        return add_lines([_size(line) for line in named])
    return _none_paid(y, sounds_like)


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
    "living_stock_gains": _living_stock,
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


def statement_lines(year: YearLines) -> dict[str, Amount]:
    """Every line the report gives clearly for this year."""
    found: dict[str, Amount | None] = {}
    for name, rule in _LINES.items():
        try:
            found[name] = rule(_Year(year))
        except _UnclearError:
            continue
    # A bank lives on borrowed money: its debt says nothing.
    if bank_or_insurer(year) is False:
        found["borrowings"] = borrowings(year)
    return {name: amount for name, amount in found.items() if amount is not None}


def bank_or_insurer(year: YearLines) -> bool | None:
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
