"""One year of a report as tagged lines, and the exact sums the statement rules build on. Version 1.

Pure (S407 plan, decisions 6 and 7). Frozen as one rule version with `borrowings_v1.py`,
`statement_lines_v1.py` and `tables/ifrs_lines_v1.py`.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from decimal import Context, Decimal

EXACT = Context(prec=100)
TAG, SUM, STAND_IN, NONE_PRINTED = "tag", "sum", "stand-in", "none printed"
_WORD = re.compile(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+|[0-9]+|[^A-Za-z0-9]+")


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


NOTHING = Amount(Decimal(0), None, NONE_PRINTED)


def words(name: str) -> frozenset[str]:
    """ "NoncurrentLeaseLiabilities" to noncurrent, lease, liabilities."""
    return frozenset(word.lower() for word in _WORD.findall(name))


def add_lines(lines: Sequence[TaggedLine]) -> Amount:
    """An exact sum, only as precise as its coarsest part."""
    total = Decimal(0)
    for line in lines:
        total = EXACT.add(total, line.value)
    places = [line.decimals for line in lines if line.decimals is not None]
    return Amount(total, min(places, default=None), TAG if len(lines) == 1 else SUM)


def agree(left: Decimal, right: Decimal, lines: Iterable[TaggedLine]) -> bool:
    """Equal, allowing half a unit of the last printed place for each line that went into it."""
    slack = Decimal(0)
    for line in lines:
        if line.decimals is not None:
            half = Decimal(5).scaleb(-line.decimals - 1, EXACT)
            slack = EXACT.add(slack, half)
    return abs(EXACT.subtract(left, right)) <= slack
