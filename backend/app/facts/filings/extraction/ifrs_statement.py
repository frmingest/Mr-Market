"""One year of a read report as a statement (S407-T2): hands the tagged lines to the frozen rules.

The rules are `engine/world_rules/statement_lines_v1.py` and `tax_lines_v1.py`; this file only changes the
shape of the data.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date

from app.engine.tables import ifrs_lines_v1 as t
from app.engine.world_rules.statement_lines_v1 import bank_or_insurer, statement_lines
from app.engine.world_rules.tagged_lines_v1 import Amount, TaggedLine, YearLines
from app.engine.world_rules.tax_lines_v1 import tax_lines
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
            for name, amount in {**statement_lines(year), **tax_lines(year)}.items()
        },
        bank_or_insurer=bank_or_insurer(year),
    )
