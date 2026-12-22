"""What a company has borrowed at year end. Version 1 (S407 plan, decision 7).

Pure: one year's tagged lines in, an amount or None out. None is "unknown": a missing debt line must never
read as no debt, because a wall of basalt has to be proven (constitution rule 2, S407-AC7).

Borrowings are read from the face of the balance sheet. A section (the lines above a liabilities subtotal)
counts only when its lines add up to the subtotal within the rounding they are printed with, and the
sections together must be all the company owes: total assets less equity. Then each line must be placed: a
borrowing, or a liability known to hold none. One line that cannot be placed makes the figure unknown.

Provenance: `_liability_reconciliation` and `_resolve_total_debt` in Aladdin's
`reuse-parts/backend/app/facts/filings/extraction/ixbrl.py`, made stricter: Aladdin kept a debt it could not
reconcile, at a lower confidence. Leases count only inside one printed line with borrowings.
"""

from __future__ import annotations

from collections.abc import Sequence

from app.engine.tables import ifrs_lines_v1 as t
from app.engine.world_rules.tagged_lines_v1 import (
    EXACT,
    NOTHING,
    Amount,
    TaggedLine,
    YearLines,
    add_lines,
    agree,
    words,
)


def is_borrowing(line: TaggedLine) -> bool:
    if not line.own:
        return line.name in t.BORROWING_LINES
    said = words(line.name)
    if not said <= t.DEBT_WORDS | t.LEASE_WORDS | t.WORDS_BESIDE_DEBT:
        return False
    return bool(said & t.DEBT_WORDS and said & t.LEASE_WORDS and said & t.JOINING_WORDS)


def holds_no_debt(line: TaggedLine) -> bool:
    """A liability whose name leaves no room for a loan."""
    if not line.own and line.name in t.HOLDS_NO_DEBT:
        return True
    said = words(line.name)
    if (
        not said & t.JOINING_WORDS
    ):  # one thing: "derivative financial", "interest bearing lease debt"
        if said & t.DERIVATIVE_WORDS:
            said -= {"financial"}
        if said & t.LEASE_WORDS:
            said -= t.INTEREST_WORDS | {"debt"}
    return bool(said & t.WORDS_THAT_SETTLE) and (
        said <= t.WORDS_THAT_SETTLE | t.WORDS_THAT_ADD_NOTHING
    )


def _sounds_like_debt(name: str) -> bool:
    return bool(t.SOUNDS_LIKE_DEBT.search(name) and not t.OWED_TO_US.search(name))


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


def owed(year: YearLines) -> list[list[TaggedLine]] | None:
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
        rest = EXACT.subtract(assets.value, equity.value)
        if not agree(add_lines(printed).value, rest, (*printed, assets, equity)):
            continue
        total = year.ifrs(t.LIABILITIES, instant=True)
        if total is None:
            return None if t.LIABILITIES in year.unclear_ifrs else sections
        fits = agree(add_lines(printed).value, total.value, (*printed, total))
        return sections if fits else None
    return None


def _borrowed_in(section: Sequence[TaggedLine]) -> list[TaggedLine] | None:
    """The borrowings in one section, or None when a line in it cannot be placed."""
    borrowed = [line for line in section if is_borrowing(line)]
    prints_debt = any(line.value != 0 for line in borrowed)
    for line in section:
        if line.value == 0 or is_borrowing(line) or holds_no_debt(line):
            continue
        if not prints_debt or line.own or line.name not in t.FINE_BESIDE_DEBT:
            return None
    return borrowed


def _same_story(
    amount: Amount, on: Sequence[TaggedLine], off: TaggedLine, currency: str
) -> bool:
    """Does a debt tagged off the balance sheet fit what is on it?"""
    if not off.own and off.name not in t.BORROWING_LINES:
        return True
    if not is_borrowing(off):
        return not _sounds_like_debt(off.name)
    if off.unit != currency or off.value < 0:
        return False
    if off.name == t.BORROWINGS_TOTAL:
        return agree(off.value, amount.value, (*on, off))
    return off.value <= amount.value


def borrowings(year: YearLines) -> Amount | None:
    """Interest-bearing debt at year end, or None when the report leaves any doubt."""
    if year.unclear_ifrs & t.BORROWING_LINES:
        return None
    if any(_sounds_like_debt(name) for name in year.unclear_own):
        return None
    sections = owed(year)
    if sections is None:
        return None
    borrowed: list[TaggedLine] = []
    for section in sections:
        here = _borrowed_in(section)
        if here is None or any(line.value < 0 for line in here):
            return None
        borrowed += here
    amount = add_lines(borrowed) if borrowed else NOTHING
    on_face = {id(line) for section in sections for line in section}
    off = [x for x in year.lines if x.instant and x.value != 0 and id(x) not in on_face]
    fits = all(_same_story(amount, borrowed, x, year.currency) for x in off)
    return amount if fits else None
