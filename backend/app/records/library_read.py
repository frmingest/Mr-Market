"""Reads what the library shows from the stored reports (S110-T1, plan decisions 2 to 4). Writes nothing, asks nobody.

Which report speaks for a year is S407's one rule (`filing_for_each_year`). A year whose report gave no figure is not
a year here.
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.facts.filings.newest_report import newest_first
from app.facts.filings.store import READ, filing_for_each_year
from app.models.filings import Filing, FilingLine
from app.models.world_facts import Company
from app.records.library import LINES, YEARS_SHOWN, Report, Shelf, shelf
from app.world.gather import held_quantities


@dataclass(frozen=True)
class Place:
    company: Company
    shelf: Shelf


@dataclass(frozen=True)
class Year:
    year_end: date
    currency: str | None  # None: the report gave no money line for this year
    message_id: str
    values: dict[str, Decimal]  # a line that is not here was not found


@dataclass(frozen=True)
class Book:
    company: Company
    shelf: Shelf
    published_at: datetime
    url: str
    years: list[Year]  # newest first


def _utc(at: datetime) -> datetime:
    return at.replace(tzinfo=UTC) if at.tzinfo is None else at  # SQLite drops the zone


def _filings(
    session: Session, company_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[Filing]]:
    """Each announcement once, by its newest reading."""
    newest: dict[tuple[uuid.UUID, str], Filing] = {}
    for f in session.scalars(
        select(Filing)
        .where(Filing.company_id.in_(company_ids))
        .order_by(Filing.fetched_at, Filing.reader_version)
    ):
        newest[f.company_id, f.message_id] = f
    found: dict[uuid.UUID, list[Filing]] = defaultdict(list)
    for (company_id, _), f in newest.items():
        found[company_id].append(f)
    return found


def _reports(filings: list[Filing]) -> list[Report]:
    return [
        Report(f.message_id, _utc(f.published_at), f.outcome == READ) for f in filings
    ]


def _years(session: Session, company_id: uuid.UUID) -> list[Year]:
    """Every year with a figure, newest first, each whole from the one report that speaks for it."""
    speaks = filing_for_each_year(session, company_id)
    lines: dict[tuple[uuid.UUID, date], list[FilingLine]] = defaultdict(list)
    for line in session.scalars(
        select(FilingLine).where(
            FilingLine.filing_id.in_([f.id for f in speaks.values()]),
            FilingLine.line.in_(LINES),
        )
    ):
        lines[line.filing_id, line.year_end].append(line)
    return [
        Year(
            year_end=year_end,
            currency=next((x.currency for x in found if x.currency), None),
            message_id=filing.message_id,
            values={x.line: x.value for x in found},
        )
        for year_end, filing in sorted(speaks.items(), reverse=True)
        if (found := lines[filing.id, year_end])
    ]


def _held(session: Session) -> list[Company]:
    ids = list(held_quantities(session))
    companies = session.scalars(select(Company).where(Company.id.in_(ids)))
    return sorted(companies, key=lambda c: (c.name.casefold(), str(c.id)))


def _shelf(
    company: Company, filings: list[Filing], years: list[Year], today: date
) -> Shelf:
    return shelf(
        exchange=company.exchange,
        instrument_type=company.instrument_type,
        reports=_reports(filings),
        years=[y.year_end for y in years],
        today=today,
    )


def read_places(session: Session, today: date) -> list[Place]:
    """Every held company in name order, with what the library has of it."""
    companies = _held(session)
    filings = _filings(session, [c.id for c in companies])
    places = []
    for c in companies:
        of_it = filings.get(c.id, [])
        years = _years(session, c.id) if of_it else []
        places.append(Place(c, _shelf(c, of_it, years, today)))
    return places


def read_book(session: Session, company_id: uuid.UUID, today: date) -> Book | None:
    """One company's figures. None: not held, or no report of it is read."""
    company = next((c for c in _held(session) if c.id == company_id), None)
    if company is None:
        return None
    filings = _filings(session, [company_id]).get(company_id, [])
    years = _years(session, company_id)
    read = {f.message_id: f for f in filings if f.outcome == READ}
    if not years or not read:
        return None
    newest = newest_first(r for r in _reports(filings) if r.read)[0]
    return Book(
        company=company,
        shelf=_shelf(company, filings, years, today),
        published_at=newest.published_at,
        url=read[newest.message_id].url,
        years=years[:YEARS_SHOWN],
    )
