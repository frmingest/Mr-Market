"""What a company has borrowed, and which untagged payments are really none. Version 1 (S407 plan, decision 7).

Pure: one year's tagged lines in, an amount or None out. None is "unknown": a missing debt line must never
read as no debt, because a wall of basalt has to be proven (constitution rule 2, S407-AC7).

Borrowings are read from the face of the balance sheet. A section (the lines above a liabilities subtotal)
counts only when its lines add up to the subtotal within the rounding they are printed with, and the
sections together must be all the company owes: total assets less equity. Then every line is accounted for,
and no borrowings line means no borrowings, unless a line's name leaves room for doubt.

Provenance: `_liability_reconciliation` and `_resolve_total_debt` in Aladdin's
`reuse-parts/backend/app/facts/filings/extraction/ixbrl.py`, made stricter: Aladdin kept a debt it could not
reconcile, at a lower confidence. Leases count only inside one printed line with borrowings.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from decimal import Context, Decimal

from app.engine.tables import ifrs_lines_v1 as t

_EXACT = Context(prec=100)

TAG, SUM, STAND_IN, NONE_PRINTED = "tag", "sum", "stand-in", "none printed"


@dataclass(frozen=True)
class TaggedLine:
    name: str  # without the vocabulary in front
    own: bool  # the company's own tag, not an IFRS one
    value: Decimal
    unit: str
    decimals: int | None  # places the printing is right to; None: exact or not stated
    instant: bool  # a closing balance, not a year's total


@dataclass(frozen=True)
class YearLines:
    """One year of one report: its lines in print order, and the tags that gave no clear value."""

    lines: tuple[TaggedLine, ...]
    currency: str
    unclear_ifrs: frozenset[str] = field(default_factory=frozenset)
    unclear_own: frozenset[str] = field(default_factory=frozenset)

    def ifrs(self, name: str, *, instant: bool) -> TaggedLine | None:
        """The IFRS line of this name in the report's currency, or None."""
        for line in self.lines:
            if line.name == name and not line.own and line.instant == instant:
                return line if line.unit == self.currency else None
        return None

    def sounds(self, pattern: re.Pattern[str]) -> bool:
        """Is anything of this name tagged for the year, other than a clear zero?"""
        names = [line.name for line in self.lines if line.value != 0]
        return any(
            pattern.search(n) for n in (*names, *self.unclear_ifrs, *self.unclear_own)
        )


@dataclass(frozen=True)
class Amount:
    value: Decimal
    decimals: int | None
    how: str


def add_lines(lines: Sequence[TaggedLine]) -> Amount:
    """An exact sum, only as precise as its coarsest part."""
    total = Decimal(0)
    for line in lines:
        total = _EXACT.add(total, line.value)
    places = [line.decimals for line in lines if line.decimals is not None]
    return Amount(total, min(places, default=None), TAG if len(lines) == 1 else SUM)


def agree(left: Decimal, right: Decimal, lines: Iterable[TaggedLine]) -> bool:
    """Equal, allowing half a unit of the last printed place for each line that went into it."""
    slack = Decimal(0)
    for line in lines:
        if line.decimals is not None:
            half = Decimal(5).scaleb(-line.decimals - 1, _EXACT)
            slack = _EXACT.add(slack, half)
    return abs(_EXACT.subtract(left, right)) <= slack


def _is_borrowing(line: TaggedLine) -> bool:
    if not line.own:
        return line.name in t.BORROWING_LINES
    return bool(
        t.DEBT_WITH_LEASES_OWN.search(line.name) and not t.NOT_OWED.search(line.name)
    )


def _sounds_like_debt(name: str) -> bool:
    return bool(t.SOUNDS_LIKE_DEBT.search(name) and not t.NOT_OWED.search(name))


def _in_doubt(year: YearLines) -> bool:
    """A debt that is tagged but cannot be used: no figure built without it would be right."""
    if year.unclear_ifrs & t.BORROWING_LINES:
        return True
    if any(_sounds_like_debt(name) for name in year.unclear_own):
        return True
    for line in year.lines:
        if not line.instant or line.value == 0:
            continue
        if _is_borrowing(line):
            if line.unit != year.currency or line.value < 0:
                return True
        elif line.own and _sounds_like_debt(line.name):
            return True
    return False


def _section(sheet: Sequence[TaggedLine], subtotal: str) -> list[TaggedLine] | None:
    """The lines printed above a subtotal, when they add up to it. None when they do not."""
    at = next(
        (i for i, x in enumerate(sheet) if x.name == subtotal and not x.own), None
    )
    if at is None:
        return None
    parts: list[TaggedLine] = []
    inner: list[TaggedLine] | None = None
    for line in reversed(sheet[:at]):
        if not line.own and line.name in t.SECTION_EDGES:
            break
        parts.append(line)
        if not line.own and line.name == t.CURRENT_BEFORE_HELD_FOR_SALE:
            inner = _section(sheet, line.name)
            if inner is None:
                return None
            break
    if not parts or not agree(
        add_lines(parts).value, sheet[at].value, (*parts, sheet[at])
    ):
        return None
    return parts if inner is None else [*inner, *parts[:-1]]


def _sections(year: YearLines) -> list[list[TaggedLine]] | None:
    """Every liability on the balance sheet, in sections that add up. None when any is unaccounted for."""
    sheet = [x for x in year.lines if x.instant and x.unit == year.currency]
    assets = year.ifrs(t.ASSETS, instant=True)
    equity = year.ifrs(t.EQUITY, instant=True)
    if assets is None or equity is None:
        return None
    for subtotals in ((t.NONCURRENT, t.CURRENT), (t.LIABILITIES,)):
        printed = [
            x for s in subtotals if (x := year.ifrs(s, instant=True)) is not None
        ]
        found = [_section(sheet, s) for s in subtotals]
        sections = [s for s in found if s is not None]
        if len(sections) < len(subtotals):
            continue
        owed = _EXACT.subtract(assets.value, equity.value)
        if agree(add_lines(printed).value, owed, (*printed, assets, equity)):
            return sections
    return None


def _holds_no_debt(line: TaggedLine) -> bool:
    if line.value == 0:
        return True
    return bool(
        t.HOLDS_NO_DEBT.search(line.name) and not t.SOUNDS_LIKE_DEBT.search(line.name)
    )


def _from_sections(
    sections: Sequence[Sequence[TaggedLine]], elsewhere: Sequence[TaggedLine]
) -> Amount | None:
    borrowed: list[TaggedLine] = []
    for section in sections:
        here = [line for line in section if _is_borrowing(line)]
        if not here and not all(_holds_no_debt(line) for line in section):
            return None
        borrowed += here
    amount = add_lines(borrowed) if borrowed else Amount(Decimal(0), None, NONE_PRINTED)
    # The same debt tagged somewhere else must tell the same story.
    for line in elsewhere:
        if line.name == t.BORROWINGS_TOTAL:
            if not agree(line.value, amount.value, (*borrowed, line)):
                return None
        elif line.value > amount.value:
            return None
    return amount


def _from_totals(year: YearLines, tagged: Sequence[TaggedLine]) -> Amount | None:
    """The balance sheet does not add up here: only the tags that mean a whole total will do."""
    by_name = {line.name: line for line in tagged}
    total = by_name.pop(t.BORROWINGS_TOTAL, None)
    long = by_name.pop(t.BORROWINGS_NONCURRENT, None)
    short = by_name.pop(t.BORROWINGS_CURRENT, None)
    if by_name or (long is None) != (short is None):
        return None  # a part, or one side: the rest may be missing
    if long is not None and short is not None:
        both = add_lines([long, short])
        if total is None:
            return both
        if not agree(total.value, both.value, (long, short, total)):
            return None
    if total is None:
        return None
    assets = year.ifrs(t.ASSETS, instant=True)
    if assets is not None and total.value > assets.value:
        equity = year.ifrs(t.EQUITY, instant=True)
        if equity is None or equity.value >= 0:
            return None
    return add_lines([total])


def borrowings(year: YearLines) -> Amount | None:
    """Interest-bearing debt at year end, or None when the report leaves any doubt."""
    if _in_doubt(year):
        return None
    tagged = [x for x in year.lines if x.instant and x.value != 0 and _is_borrowing(x)]
    sections = _sections(year)
    if sections is None:
        return _from_totals(year, tagged)
    on_face = {id(line) for section in sections for line in section}
    return _from_sections(sections, [x for x in tagged if id(x) not in on_face])


# ---- what is not printed ------------------------------------------------------------
_NONE = Amount(Decimal(0), None, NONE_PRINTED)


def none_paid(year: YearLines, sounds_like: re.Pattern[str]) -> Amount | None:
    """Zero for a payment no line names, given a full cash flow statement and a balance sheet that shows no
    such debt either. Reports must tag every line of both, so silence there is an answer. Else None."""
    if any(year.ifrs(name, instant=False) is None for name in t.CASH_FLOW_TOTALS):
        return None
    has = {
        name: year.ifrs(name, instant=True) is not None
        for name in (t.ASSETS, t.EQUITY, t.LIABILITIES, t.NONCURRENT, t.CURRENT)
    }
    if not (has[t.ASSETS] and has[t.EQUITY]):
        return None
    if not (has[t.LIABILITIES] or (has[t.NONCURRENT] and has[t.CURRENT])):
        return None
    return None if year.sounds(sounds_like) else _NONE


def none_discontinued(year: YearLines) -> Amount | None:
    """Zero profit from discontinued operations, given an income statement that names none. Else None."""
    profit = year.ifrs(t.PROFIT, instant=False)
    if profit is None or year.ifrs(t.PROFIT_BEFORE_TAX, instant=False) is None:
        return None
    if (
        year.sounds(t.SOUNDS_LIKE_DISCONTINUED)
        or t.PROFIT_CONTINUING in year.unclear_ifrs
    ):
        return None
    going_on = year.ifrs(t.PROFIT_CONTINUING, instant=False)
    if going_on and not agree(going_on.value, profit.value, (going_on, profit)):
        return None
    return _NONE
