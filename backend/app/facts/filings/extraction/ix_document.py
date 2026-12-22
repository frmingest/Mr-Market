"""A report file to its yearly group totals (S407-T1).

Provenance: Aladdin `extraction/ixbrl.py` (`parse_ixbrl`, `_repair_xhtml`, `map_tagged_facts`), split and
tightened (S407 plan, decisions 4, 6 and 11). No page text is kept.

The file is outside data (constitution rule 5): only tagged numbers leave this module. Entities, DTDs and
the network are off, and a file that declares its own entities is refused. Aladdin's lenient fallbacks are
gone: a file that is still not XML after the small repair is refused, because a guess could change a number.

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

from app.facts.filings.extraction.ix_contexts import Period, read_periods, read_units
from app.facts.filings.extraction.ix_numbers import IX, read_decimals, read_number
from app.facts.filings.extraction.ixbrl_slim import strip_embedded_media

_IFRS = re.compile(
    r"https?://xbrl\.ifrs\.org/taxonomy/\d{4}-\d{2}-\d{2}/ifrs-full", re.ASCII
)
_OPENING = re.compile(rb"<(style|script)\b[^<>]*>", re.IGNORECASE)
_BARE_AMPERSAND = re.compile(rb"&(?!(?:#\d+|#x[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);)")
_EXACT = Context(prec=100)


class ReportUnreadableError(ValueError):
    """The file is not a tagged report this reader accepts. The message never quotes the file."""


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

    def fact(self, concept: str, year_end: date) -> AnnualFact | None:
        return self._by_key.get((concept, year_end))


@dataclass(frozen=True)
class _Printing:
    value: Decimal | None  # None: tagged, but not readable
    unit: str | None
    stated: bool
    decimals: int | None
    instant: bool


def _parse_strict(content: bytes) -> etree._Element | None:
    parser = etree.XMLParser(
        huge_tree=True,
        resolve_entities=False,
        no_network=True,
        load_dtd=False,
        recover=False,
    )
    try:
        return etree.fromstring(content, parser)
    except (etree.XMLSyntaxError, ValueError):
        return None


def _repair(content: bytes) -> bytes:
    """Escape '<' and '&' inside embedded CSS and scripts, and bare '&'. No tagged value is touched.

    One forward pass: each block is searched once, so a crafted file cannot make it slow.
    """
    lowered = content.lower()
    parts: list[bytes] = []
    at = 0
    while (opening := _OPENING.search(content, at)) is not None:
        closing = lowered.find(b"</" + opening.group(1).lower(), opening.end())
        if closing < 0:
            break  # never closed: not repairable, the strict read refuses it
        parts.append(content[at : opening.end()])
        block = content[opening.end() : closing]
        parts.append(block.replace(b"&", b"&amp;").replace(b"<", b"&lt;"))
        at = closing
    parts.append(content[at:])
    return _BARE_AMPERSAND.sub(b"&amp;", b"".join(parts))


def _parse(content: bytes) -> etree._Element:
    root = _parse_strict(content)
    if root is None:
        root = _parse_strict(_repair(content))
    if root is None:
        raise ReportUnreadableError("the file is not well-formed XML")
    dtd = root.getroottree().docinfo.internalDTD
    # lxml-stubs lacks `entities`
    if dtd is not None and dtd.entities():  # type: ignore[attr-defined]
        raise ReportUnreadableError("the file declares its own entities")
    return root


def _concept(element: etree._Element) -> str | None:
    prefix, _, name = (element.get("name") or "").strip().rpartition(":")
    space = element.nsmap.get(prefix) if prefix else None
    if not name or space is None:
        return None
    return f"{'ifrs-full' if _IFRS.fullmatch(space) else 'own'}:{name}"


def _one_value(printings: Sequence[_Printing]) -> _Printing | None:
    """The one value all printings agree on, in its most precise printing; else None."""
    exact = [p for p in printings if p.stated and p.decimals is None]
    placed = [p for p in printings if p.decimals is not None]
    unstated = [p for p in printings if not p.stated]
    best = exact[0] if exact else None
    if best is None and placed:
        best = max(placed, key=lambda p: p.decimals or 0)
    if best is None:
        best = unstated[0]
    if best.value is None or best.unit is None:
        return None
    for other in printings:
        if other.value is None or other.unit != best.unit:
            return None
        gap = abs(_EXACT.subtract(best.value, other.value))
        allowed = (
            Decimal(0)
            if other.decimals is None or other is best
            else Decimal(5).scaleb(-other.decimals - 1, _EXACT)
        )
        # Same precision, different values: two values, however small the gap.
        if other.decimals == best.decimals:
            allowed = Decimal(0)
        if gap > allowed:
            return None
    return best


def _printings(
    root: etree._Element, periods: dict[str, Period], years: set[date]
) -> dict[tuple[str, date], list[_Printing]]:
    units = read_units(root)
    found: dict[tuple[str, date], list[_Printing]] = defaultdict(list)
    for element in root.iter(f"{{{IX}}}nonFraction"):
        concept = _concept(element)
        period = periods.get(element.get("contextRef") or "")
        if concept is None or period is None or not period.whole_group:
            continue
        if period.end not in years or not (period.instant or period.full_year):
            continue
        stated, decimals = read_decimals(element)
        found[(concept, period.end)].append(
            _Printing(
                value=read_number(element),
                unit=units.get(element.get("unitRef") or ""),
                stated=stated,
                decimals=decimals,
                instant=period.instant,
            )
        )
    return found


def read_report(content: bytes) -> ReadReport:
    """Every yearly group total the report tags once and clearly. Raises `ReportUnreadableError`."""
    root = _parse(strip_embedded_media(content).content)
    periods = read_periods(root)
    if not periods:
        raise ReportUnreadableError("the file has no tagged periods")
    years = {p.end for p in periods.values() if p.whole_group and p.full_year}
    facts: dict[tuple[str, date], AnnualFact] = {}
    for (concept, year_end), printings in _printings(root, periods, years).items():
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
