"""Reads what `facts_v1` needs from the stored reports (S408-T2). Writes nothing, asks nobody.

The figures are the library's (S110) and the returns record is the ring's (S112): the same readers and the
same rule, no maths here. It reads no why, look back or Book table.
"""

from __future__ import annotations

import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.brain.facts_v1 import Amount, Fact, build_facts
from app.engine.world_rules.returns_record_v1 import returns_record
from app.facts.filings.worth_store import filed_years_of
from app.models.filings import FilingLine
from app.records.library import LINES
from app.records.library_read import read_book


def load_facts(
    db: Session, company_id: uuid.UUID, today: date
) -> tuple[Fact, ...] | None:
    """None: not held, or no report of it is read."""
    book = read_book(db, company_id, today)
    if book is None:
        return None
    said: dict[tuple[uuid.UUID, date], dict[str, Amount]] = {}
    for line in db.scalars(
        select(FilingLine).where(
            FilingLine.filing_id.in_([y.filing.id for y in book.years]),
            FilingLine.line.in_(LINES),
        )
    ):
        of_year = said.setdefault((line.filing_id, line.year_end), {})
        of_year[line.line] = Amount(line.value, line.currency)
    newest = book.years[0].filing.id
    filed = filed_years_of(db, [company_id]).get(company_id, [])
    record = returns_record(
        filed,
        instrument_type=book.company.instrument_type,
        sector=book.company.sector,
        today=today,
    )
    return build_facts(
        [(y.year_end, said[y.filing.id, y.year_end]) for y in book.years],
        filed,
        {end: lines for (filing, end), lines in said.items() if filing == newest},
        record,
    )
