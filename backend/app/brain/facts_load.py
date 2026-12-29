"""Reads what `facts_v1` needs from the stored reports (S408-T2). Writes nothing, asks nobody.

The figures are the library's (S110) and the returns record is the ring's (S112): the same readers and the
same rule, no maths here. It reads no why, look back or Book table.
"""

from __future__ import annotations

import uuid
from collections.abc import Sequence
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.brain.facts_v1 import Amount, Fact, build_facts
from app.engine.world_rules.returns_record_v1 import returns_record
from app.facts.filings.worth_store import filed_years_of
from app.models.filings import FilingLine
from app.records.library import LINES, YEARS_SHOWN
from app.records.library_read import Place, read_places


def load_facts_for(
    db: Session, places: Sequence[Place], today: date
) -> dict[uuid.UUID, tuple[Fact, ...]]:
    """The facts of each company with a read report, in the same few queries for one or for all.
    One with no read report is not in it."""
    shown = {p.company.id: p.years[:YEARS_SHOWN] for p in places if p.years}
    said: dict[tuple[uuid.UUID, date], dict[str, Amount]] = {}
    for line in db.scalars(
        select(FilingLine).where(
            FilingLine.filing_id.in_(
                {y.filing.id for years in shown.values() for y in years}
            ),
            FilingLine.line.in_(LINES),
        )
    ):
        of_year = said.setdefault((line.filing_id, line.year_end), {})
        of_year[line.line] = Amount(line.value, line.currency)
    filed = filed_years_of(db, list(shown))
    found = {}
    for place in places:
        company = place.company
        years = shown.get(company.id)
        if years is None:
            continue
        newest = years[0].filing.id
        of_it = filed.get(company.id, [])
        record = returns_record(
            of_it,
            instrument_type=company.instrument_type,
            sector=company.sector,
            today=today,
        )
        found[company.id] = build_facts(
            [(y.year_end, said[y.filing.id, y.year_end]) for y in years],
            of_it,
            {end: lines for (filing, end), lines in said.items() if filing == newest},
            record,
        )
    return found


def load_facts(
    db: Session, company_id: uuid.UUID, today: date
) -> tuple[Fact, ...] | None:
    """None: not held, or no report of it is read."""
    places = [p for p in read_places(db, today) if p.company.id == company_id]
    return load_facts_for(db, places, today).get(company_id)
