"""A report file to its yearly group totals (S407-T1).

Provenance: Aladdin `extraction/ixbrl.py` (`map_tagged_facts`), split and tightened (S407 plan, decisions 4
and 6). No page text is kept: only tagged numbers leave this module (constitution rule 5).

A line and year counts once: the whole group, a full year or its closing date, one unit, one value. Two
different values give no value. Two printings of one number, one of them rounded, are one value.
"""

from __future__ import annotations

import re
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import date
from decimal import Context, Decimal

from lxml import etree

from app.facts.filings.extraction.ix_contexts import (
    Period,
    in_scope,
    read_periods,
    read_units,
)
from app.facts.filings.extraction.ix_file import ReportUnreadableError, parse_file
from app.facts.filings.extraction.ix_numbers import IX, read_decimals, read_number

_IFRS = re.compile(
    r"https?://xbrl\.ifrs\.org/taxonomy/\d{4}-\d{2}-\d{2}/ifrs-full", re.ASCII
)
_EXACT = Context(prec=100)
# The longest IFRS name has 234 letters and a real report uses some hundreds of tags. Later steps match
# names against patterns, so a file far past both is refused.
_LONGEST_NAME = 500
_MOST_TAGS = 20_000


@dataclass(frozen=True)
class AnnualFact:
    concept: str  # "ifrs-full:Assets"; "own:Name" for any other vocabulary
    year_end: date
    value: Decimal
    unit: str  # "NOK", "shares" or "NOK/shares"
    decimals: int | None  # places the printing is right to; None: exact or not stated
    instant: bool  # a closing balance, not a year's total


@dataclass(frozen=True)
class ReadReport:
    facts: tuple[AnnualFact, ...]
    year_ends: tuple[date, ...]  # newest first
    _by_key: dict[tuple[str, date], AnnualFact] = field(repr=False, compare=False)
    _tagged: frozenset[tuple[str, date]] = field(repr=False, compare=False)
    _undated: frozenset[str] = field(repr=False, compare=False)

    def fact(self, concept: str, year_end: date) -> AnnualFact | None:
        return self._by_key.get((concept, year_end))

    def in_print_order(self, year_end: date) -> tuple[AnnualFact, ...]:
        """One year's facts, each where the report first prints it."""
        return tuple(f for f in self._by_key.values() if f.year_end == year_end)

    def unclear(self, year_end: date) -> frozenset[str]:
        """Tags the report uses for this year that gave no fact: two values, no unit, only a part of the
        group. They are not the same as tags the report does not use: a line named here is not absent."""
        tagged = {concept for concept, year in self._tagged if year == year_end}
        return frozenset(
            c for c in tagged | self._undated if (c, year_end) not in self._by_key
        )


@dataclass(frozen=True)
class _Printing:
    value: Decimal | None  # None: tagged, but not readable
    unit: str | None
    stated: bool
    decimals: int | None
    instant: bool


def _concept(element: etree._Element, scope: dict[str, str]) -> str | None:
    prefix, _, name = (element.get("name") or "").strip().rpartition(":")
    space = scope.get(prefix) if prefix else None
    if not name or space is None:
        return None
    if len(name) > _LONGEST_NAME:
        raise ReportUnreadableError("a tag name is too long")
    return f"{'ifrs-full' if _IFRS.fullmatch(space) else 'own'}:{name}"


def _is_rounded_copy(copy: _Printing, best: _Printing) -> bool:
    """`copy` prints `best` rounded to the coarser place it states, and to no other place."""
    if copy.value is None or best.value is None or copy.decimals is None:
        return False
    if best.decimals is not None and copy.decimals >= best.decimals:
        return False
    unit = Decimal(1).scaleb(-copy.decimals, _EXACT)
    if _EXACT.remainder(copy.value, unit) != 0:
        return False
    gap = abs(_EXACT.subtract(best.value, copy.value))
    return _EXACT.multiply(gap, Decimal(2)) <= unit


def _one_value(printings: Sequence[_Printing]) -> _Printing | None:
    """The one value all printings agree on, in its most precise printing; else None.

    A copy that is nil, unreadable or without a unit also gives None: the line is then unclear, not known.
    """
    if any(p.value is None or p.unit != printings[0].unit for p in printings):
        return None
    if printings[0].unit is None:
        return None
    by_place: dict[int | None, Decimal | None] = {}
    for (
        p
    ) in printings:  # one value for each stated precision (None: exact or not stated)
        if by_place.setdefault(p.decimals, p.value) != p.value:
            return None
    best = max(
        printings,
        key=lambda p: (p.stated and p.decimals is None, p.stated, p.decimals or 0),
    )
    for p in printings:
        if p.value != best.value and not _is_rounded_copy(p, best):
            return None
    return best


@dataclass
class _Tags:
    """The usable printings of each line and year, every line and year tagged at all, and the tags whose
    period cannot be read: those could belong to any year."""

    found: dict[tuple[str, date], list[_Printing]] = field(
        default_factory=lambda: defaultdict(list)
    )
    tagged: set[tuple[str, date]] = field(default_factory=set)
    undated: set[str] = field(default_factory=set)


def _printings(
    root: etree._Element, periods: dict[str, Period], years: set[date]
) -> _Tags:
    units = read_units(root)
    tags = _Tags()
    names: set[str] = set()
    for element, scope in in_scope(root, f"{{{IX}}}nonFraction"):
        concept = _concept(element, scope)
        period = periods.get(element.get("contextRef") or "")
        if concept is None:
            continue
        names.add(concept)
        if len(names) > _MOST_TAGS:
            raise ReportUnreadableError("the file uses too many different tags")
        if period is None:
            tags.undated.add(concept)
            continue
        if period.end not in years:
            continue
        tags.tagged.add((concept, period.end))
        if not period.whole_group:
            continue
        if not (period.instant or period.full_year):
            continue
        stated, decimals = read_decimals(element)
        tags.found[(concept, period.end)].append(
            _Printing(
                value=read_number(element),
                unit=units.get(element.get("unitRef") or ""),
                stated=stated,
                decimals=decimals,
                instant=period.instant,
            )
        )
    return tags


def read_report(content: bytes) -> ReadReport:
    """Every yearly group total the report tags once and clearly. Raises `ReportUnreadableError`."""
    root = parse_file(content)
    periods = read_periods(root)
    if not periods:
        raise ReportUnreadableError("the file has no tagged periods")
    years = {p.end for p in periods.values() if p.whole_group and p.full_year}
    facts: dict[tuple[str, date], AnnualFact] = {}
    tags = _printings(root, periods, years)
    for (concept, year_end), printings in tags.found.items():
        best = _one_value(printings)
        if best is None or best.value is None or best.unit is None:
            continue
        facts[(concept, year_end)] = AnnualFact(
            concept, year_end, best.value, best.unit, best.decimals, best.instant
        )
    return ReadReport(
        facts=tuple(facts[key] for key in sorted(facts)),
        year_ends=tuple(sorted(years, reverse=True)),
        _by_key=facts,
        _tagged=frozenset(tags.tagged),
        _undated=frozenset(tags.undated),
    )


def add_facts(facts: Sequence[AnnualFact | None]) -> Decimal | None:
    """An exact sum of one year's lines in one unit. None if a part is missing or the parts do not match."""
    known = [f for f in facts if f is not None]
    if not known or len(known) != len(facts):
        return None
    if len({(f.unit, f.year_end) for f in known}) != 1:
        return None
    total = Decimal(0)
    for fact in known:
        total = _EXACT.add(total, fact.value)
    return total
