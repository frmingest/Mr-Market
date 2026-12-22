"""Periods and units of an inline-XBRL report (S407-T1).

Provenance: Aladdin `extraction/ixbrl.py` (`_parse_contexts`, `_parse_units`), split and tightened
(S407 plan, decisions 4 and 6). Pure: reads a parsed document, returns values.

Tightened here: anything at all inside a segment or scenario makes a period "not the whole group"; an id
defined twice in two ways is dropped; a currency counts only in the ISO 4217 namespace, never by its name.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date

from lxml import etree

from app.facts.filings.extraction.ix_file import ReportUnreadableError

XBRLI = "http://www.xbrl.org/2003/instance"
ISO4217 = "http://www.xbrl.org/2003/iso4217"

# A full year: 52 or 53 weeks and calendar years, both ends counted out (Aladdin's limits).
YEAR_MIN_DAYS = 350
YEAR_MAX_DAYS = 380

SHARES = "shares"
_DATE = re.compile(r"\d{4}-\d{2}-\d{2}", re.ASCII)
_CURRENCY = re.compile(r"[A-Z]{3}", re.ASCII)


@dataclass(frozen=True)
class Period:
    start: date | None  # None: a closing date, not a span
    end: date
    whole_group: bool

    @property
    def instant(self) -> bool:
        return self.start is None

    @property
    def full_year(self) -> bool:
        if self.start is None:
            return False
        return YEAR_MIN_DAYS <= (self.end - self.start).days <= YEAR_MAX_DAYS


def in_scope(
    root: etree._Element, tag: str
) -> Iterator[tuple[etree._Element, dict[str, str]]]:
    """Each `tag` element with the namespaces in scope at that place, in one walk of the document.

    `element.nsmap` rebuilds the scope for every element, which a crafted file makes very slow.
    The dict changes as the walk goes on: read it before the next step.
    """
    scope: dict[str, str] = {}
    outer: list[tuple[str, str | None]] = []
    for event, item in etree.iterwalk(
        root, events=("start-ns", "end-ns", "start"), tag=tag
    ):
        if event == "start-ns":
            prefix, uri = item
            outer.append((prefix, scope.get(prefix)))
            scope[prefix] = uri
        elif event == "end-ns":
            prefix, before = outer.pop()
            if before is None:
                del scope[prefix]
            else:
                scope[prefix] = before
        else:
            yield item, scope


def _x(name: str) -> str:
    return f"{{{XBRLI}}}{name}"


def _date(text: str | None) -> date | None:
    written = (text or "").strip()
    if _DATE.fullmatch(written) is None:
        return None
    try:
        return date.fromisoformat(written)
    except ValueError:
        return None


def _is_part(element: etree._Element) -> bool:
    """A segment or scenario, in any namespace, that holds anything: a part of the group, not the whole."""
    if not isinstance(element.tag, str):
        return False
    if etree.QName(element).localname not in ("segment", "scenario"):
        return False
    return len(element) > 0 or bool((element.text or "").strip())


def _period(context: etree._Element) -> Period | None:
    period = context.find(_x("period"))
    if period is None:
        return None
    whole = not any(_is_part(element) for element in context.iter())
    closing = _date(period.findtext(_x("instant")))
    if closing is not None:
        return Period(None, closing, whole)
    start = _date(period.findtext(_x("startDate")))
    end = _date(period.findtext(_x("endDate")))
    if start is None or end is None:
        return None
    return Period(start, end, whole)


def _refuse_nested(root: etree._Element) -> None:
    """A period inside a period has no meaning, and reading each one's inside would take forever."""
    inside = 0
    for event, _ in etree.iterwalk(root, events=("start", "end"), tag=_x("context")):
        inside += 1 if event == "start" else -1
        if inside > 1:
            raise ReportUnreadableError("the file has a period inside a period")


def read_periods(root: etree._Element) -> dict[str, Period]:
    """Context id to period. An unreadable context, or an id with two meanings, is left out."""
    _refuse_nested(root)
    found: dict[str, Period | None] = {}
    for context in root.iter(_x("context")):
        cid = context.get("id")
        if cid is None:
            continue
        period = _period(context)
        found[cid] = period if found.get(cid, period) == period else None
    return {cid: period for cid, period in found.items() if period is not None}


def _measure(element: etree._Element, scope: dict[str, str]) -> str | None:
    """ "NOK" for an ISO 4217 currency, "shares" for shares; anything else is not used."""
    prefix, _, name = (element.text or "").strip().rpartition(":")
    space = scope.get(prefix)
    if space == ISO4217 and _CURRENCY.fullmatch(name):
        return name
    if space == XBRLI and name == SHARES:
        return SHARES
    return None


def _one_measure(
    parent: etree._Element | None, names: dict[etree._Element, str | None]
) -> str | None:
    if parent is None:
        return None
    measures = parent.findall(_x("measure"))
    return names.get(measures[0]) if len(measures) == 1 else None


def _unit(unit: etree._Element, names: dict[etree._Element, str | None]) -> str | None:
    divide = unit.find(_x("divide"))
    if divide is None:
        return _one_measure(unit, names)
    top = _one_measure(divide.find(_x("unitNumerator")), names)
    bottom = _one_measure(divide.find(_x("unitDenominator")), names)
    if top is None or top == SHARES or bottom != SHARES:
        return None
    return f"{top}/{SHARES}"


def read_units(root: etree._Element) -> dict[str, str]:
    """Unit id to "NOK", "shares" or "NOK/shares". Others, and an id with two meanings, are left out."""
    names = {el: _measure(el, scope) for el, scope in in_scope(root, _x("measure"))}
    found: dict[str, str | None] = {}
    for unit in root.iter(_x("unit")):
        uid = unit.get("id")
        if uid is None:
            continue
        name = _unit(unit, names)
        found[uid] = name if found.get(uid, name) == name else None
    return {uid: name for uid, name in found.items() if name is not None}
