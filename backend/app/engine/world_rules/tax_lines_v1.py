"""A year's profit before tax and its income tax, version 1 (S112-T6, plan decision 2b).

Pure, and called beside `statement_lines_v1`, which is frozen and not edited. The returns record reads a
year's own tax rate from these two. The tax is kept only if profit before tax less tax is the profit of the
continuing business, within printed rounding, so a tax printed with the wrong sign is left out. Left out
means unknown, never zero.
"""

from __future__ import annotations

from decimal import Decimal

from app.engine.tables import ifrs_lines_v1 as t
from app.engine.world_rules.tagged_lines_v1 import (
    EXACT,
    TAG,
    Amount,
    TaggedLine,
    YearLines,
    agree,
)

INCOME_TAX = "IncomeTaxExpenseContinuingOperations"  # a refund is negative


class _UnclearError(Exception):
    """The report tags this line, but not in a way that can be used."""


def _find(year: YearLines, name: str) -> TaggedLine | None:
    """The IFRS line of a year's total; None when the report does not tag it at all."""
    if name in year.unclear_ifrs:
        raise _UnclearError
    for line in year.lines:
        if line.name == name and not line.own:
            if line.unit != year.currency or line.instant:
                raise _UnclearError
            return line
    return None


def _continuing(year: YearLines) -> tuple[Decimal, list[TaggedLine]] | None:
    """The profit of the continuing business, and the printed lines that make it."""
    printed = _find(year, t.PROFIT_CONTINUING)
    if printed is not None:
        return printed.value, [printed]
    profit = _find(year, t.PROFIT)
    if profit is None:
        return None
    stopped = _find(year, t.PROFIT_DISCONTINUED)
    if stopped is not None:
        return EXACT.subtract(profit.value, stopped.value), [profit, stopped]
    if year.sounds(t.SOUNDS_LIKE_DISCONTINUED):
        return None
    return profit.value, [profit]


def _amount(line: TaggedLine) -> Amount:
    return Amount(line.value, line.decimals, TAG)


def tax_lines(year: YearLines) -> dict[str, Amount]:
    """`profit_before_tax` and `income_tax`, each only when the report gives it clearly."""
    try:
        before = _find(year, t.PROFIT_BEFORE_TAX)
    except _UnclearError:
        return {}
    if before is None:
        return {}
    found = {"profit_before_tax": _amount(before)}
    try:
        tax, going_on = _find(year, INCOME_TAX), _continuing(year)
    except _UnclearError:
        return found
    if tax is not None and going_on is not None:
        profit, lines = going_on
        if agree(
            EXACT.subtract(before.value, tax.value), profit, [before, tax, *lines]
        ):
            found["income_tax"] = _amount(tax)
    return found
