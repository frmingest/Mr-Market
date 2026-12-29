"""What the Genie reads about one company, version 1 (S408-AC3, S408-AC4; plan decisions 2 to 5).

Pure: stored figures in, numbered lines of plain text out. It takes no company, so no name, sector or id can
reach the text, and it imports nothing of the owner's: no why, look back, Book, holding or price. The order is
fixed: each shown year's nine figures, newest year first; the newest year's nine directions; the returns
record; bank or insurer. Unknown stays unknown, never 0.

Provenance (constitution rules 3 and 9): `specs/408-the-genie/plan.md`. The rounding is S110-AC5's, as
`frontend/src/data/format.ts` shows figures, and the reasons are `frontend/src/data/words/marks.ts`'s.
Once frozen, a change is `facts_v2.py`, never an edit here.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_UP, Context, Decimal
from typing import Final

from app.engine.tables import returns_record_v1 as t
from app.engine.world_rules.returns_record_v1 import ReturnsRecord, fiscal_years
from app.engine.world_rules.worth_for_v1 import ReportedYear
from app.records.library import LINES, SHARES

_EXACT = Context(prec=60)  # more digits than the column holds
# Two year ends this far apart close two years of one length. A 6 or 18 month year does not.
_YEAR_DAYS: Final = range(350, 381)

_LABELS: Final[dict[str, str]] = {
    "operating_profit": "Operating profit",
    "interest_paid": "Interest paid",
    "profit_to_ordinary": "Profit to the owners",
    "ordinary_equity": "Equity",
    "total_assets": "Everything it has",
    "cash": "Cash",
    "borrowings": "Borrowings",
    "capital_spending": "Spent on equipment",
    "shares": "Shares",
}

# Why a returns record is not known. A bank and a fund have their own line.
REASON_WORDS: Final[dict[str, str]] = {
    "no_report": "No yearly report is read.",
    "too_old": "The newest report is too old.",
    "newest_unclear": "The newest report's currency is unclear.",
    "class_unknown": "Not known whether it is a bank.",
    "too_few_years": "Under five years of reports.",
    "year_missing_or_twice": "A year is missing, or filed twice.",
    "two_currencies": "The years use different currencies.",
    "figure_missing": "A needed number is missing.",
    "no_money": "Cash covers all the money in the business.",
    "tax_unclear": "A year's tax is unclear, and could decide it.",
}


@dataclass(frozen=True)
class Amount:
    """A stored figure. A count of shares has no currency."""

    value: Decimal
    currency: str | None


@dataclass(frozen=True)
class Fact:
    number: int  # 1 upwards, in the order sent
    text: str
    known: bool  # False: "not found", "not known" or no record: it gives no value


def _shown(value: Decimal, shares: bool) -> tuple[str, Decimal]:
    """The figure as the library shows it, and the amount that text stands for."""
    size = abs(value)
    if size < 10_000:
        unit, places = 0, 0
    else:
        unit = 6
        if size >= 100_000_000:
            places = 0
        elif size >= 10_000_000:
            places = 1 if shares else 0
        else:
            places = 1 if size >= 1_000_000 else 2
    rounded = value.scaleb(-unit, _EXACT).quantize(
        Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP, context=_EXACT
    )
    if rounded == 0:  # never "-0"; a real amount too small for a whole number stays
        return ("0", value) if value == 0 else (f"{value.normalize(_EXACT):f}", value)
    text = f"{rounded:,f}".replace(",", " ")
    return f"{text} million" if unit else text, rounded.scaleb(unit, _EXACT)


def figure_text(value: Decimal, *, shares: bool) -> str:
    """ "1 235 million", "0.95 million", "4 000", "0" (S110-AC5)."""
    return _shown(value, shares)[0]


def _known(figures: Mapping[str, Amount], line: str) -> Amount | None:
    """A money figure with no currency says nothing."""
    found = figures.get(line)
    if found is None or not found.value.is_finite():
        return None
    return found if line == SHARES or found.currency else None


def _figure(
    line: str, year_end: date, figures: Mapping[str, Amount]
) -> tuple[str, bool]:
    head = f"{_LABELS[line]}, year to {year_end.isoformat()}"
    found = _known(figures, line)
    if found is None:
        return f"{head}: not found", False
    text = figure_text(found.value, shares=line == SHARES)
    unit = "" if line == SHARES else f" {found.currency}"
    return f"{head}: {text}{unit}", True


def _year_before(newest: date, filed: Sequence[ReportedYear]) -> date | None:
    """The year end next before the newest by fiscal name, when both years are of one length.
    None: a gap, a year claimed twice, or a longer or shorter year. The older year's length shows only
    when the year end before it is stored; when none is, it is not checked."""
    named = fiscal_years(filed)
    for name, year in named.items():
        if year is None or year.year_end != newest:
            continue
        before = named.get(name - 1)
        if before is None or not _a_year_apart(newest, before.year_end):
            return None
        if name - 2 in named:
            earlier = named[name - 2]
            if earlier is None or not _a_year_apart(before.year_end, earlier.year_end):
                return None
        return before.year_end
    return None


def _a_year_apart(later: date, earlier: date) -> bool:
    return (later - earlier).days in _YEAR_DAYS


def _direction(
    line: str,
    newest: date,
    before: date | None,
    report_years: Mapping[date, Mapping[str, Amount]],
) -> tuple[str, bool]:
    """Both figures from the one report that speaks for the newest year."""
    unknown = f"{_LABELS[line]}, change to {newest.isoformat()}: not known", False
    # No split date is stored, so two share counts are never compared.
    if line == SHARES or before is None:
        return unknown
    now = _known(report_years.get(newest, {}), line)
    then = _known(report_years.get(before, {}), line)
    if now is None or then is None or now.currency != then.currency:
        return unknown
    a, b = _shown(now.value, False)[1], _shown(then.value, False)[1]
    word = "same" if a == b else "up" if a > b else "down"
    head = f"{_LABELS[line]}, {before.isoformat()} to {newest.isoformat()}"
    return f"{head}, {now.currency}: {word}", True


def _bank_flag(newest: date, filed: Sequence[ReportedYear]) -> bool | None:
    return next((y.bank_or_insurer for y in filed if y.year_end == newest), None)


def _returns(record: ReturnsRecord, bank: bool | None) -> tuple[str, bool]:
    """`bank` is the flag the next fact states, so the two never disagree and no sector shows."""
    if record.tier == t.NOT_APPLICABLE:
        if record.reason == t.FUND:
            kind = "a fund"
        else:
            kind = "a bank or insurer" if bank else "this kind of company"
        return f"No returns record for {kind}", False
    head = "Returns record"
    if record.year_end is not None:
        head += f" to {record.year_end.isoformat()}"
    if record.reason is not None or record.hurdle is None:
        return f"{head}: not known. {REASON_WORDS[record.reason or '']}", False
    percent = f"{record.hurdle.scaleb(2, _EXACT).normalize(_EXACT):f}%"
    count = f"{record.good_years} of {record.years} years"
    return f"{head}: {count} returned {percent} or better", True


def _bank(newest: date, flag: bool | None) -> tuple[str, bool]:
    word = "not known" if flag is None else "yes" if flag else "no"
    return f"Bank or insurer, year to {newest.isoformat()}: {word}", flag is not None


def build_facts(
    shown: Sequence[tuple[date, Mapping[str, Amount]]],
    filed: Sequence[ReportedYear],
    report_years: Mapping[date, Mapping[str, Amount]],
    record: ReturnsRecord,
) -> tuple[Fact, ...]:
    """`shown` is the library's years, newest first, at least one. `filed` is every stored year.
    `report_years` is what the report that speaks for the newest shown year says, by year end.
    """
    newest = shown[0][0]
    before = _year_before(newest, filed)
    said = [_figure(line, end, figures) for end, figures in shown for line in LINES]
    said += [_direction(line, newest, before, report_years) for line in LINES]
    bank = _bank_flag(newest, filed)
    said += [_returns(record, bank), _bank(newest, bank)]
    return tuple(Fact(n, text, known) for n, (text, known) in enumerate(said, start=1))


def facts_text(facts: Sequence[Fact]) -> str:
    """The text that is sent: one numbered line a fact."""
    return "\n".join(f"{f.number}. {f.text}" for f in facts)


def fingerprint(text: str, *, prompt_version: str, lines_version: str) -> str:
    """SHA-256 over the sent text and both versions. A reading is current while it is the same."""
    whole = json.dumps([text, prompt_version, lines_version])
    return hashlib.sha256(whole.encode()).hexdigest()
