"""Stores what a yearly report said, and the wall lines the game reads from it (S407-T4, plan decisions 2, 3, 12).

Two layers. `filings` and `filing_lines` are only ever added to. `financial_facts` holds one set of wall
lines a year, and the set always comes whole from the newest report that covers the year: its `source`
names that report. Every kind is written, NULL when unknown, so no older year can fill a gap (AC5).
The caller commits.
"""

from __future__ import annotations

import uuid
from collections.abc import Collection, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.engine.tables import ifrs_lines_v1
from app.engine.world_rules import tax_lines_v1
from app.engine.world_rules.wall_lines_v1 import WALL_KINDS, wall_lines
from app.facts.filings.extraction.ifrs_statement import Statement
from app.facts.filings.newest_report import report_for_each_year, years_covered
from app.models.filings import Filing, FilingLine
from app.models.world_facts import FinancialFact

# Both sets of reading rules: a change of either has each report read once more (S112 plan, decision 2b).
READER_VERSION = "+".join(
    rules.__name__.rpartition(".")[2] for rules in (ifrs_lines_v1, tax_lines_v1)
)
READ, REFUSED = "read", "refused"
_SOURCE = "newsweb:"
_TOO_BIG = Decimal(10) ** 18  # `Numeric(28, 10)` holds 18 digits before the point


@dataclass(frozen=True)
class Announcement:
    """The report as Newsweb lists it."""

    message_id: str
    url: str
    published_at: datetime  # with its time zone


def _announcement(filing: Filing) -> Announcement:
    at = filing.published_at
    if at.tzinfo is None:  # SQLite gives the time back without its zone
        at = at.replace(tzinfo=UTC)
    return Announcement(filing.message_id, filing.url, at)


def known_reports(db: Session, company_id: uuid.UUID) -> dict[str, str]:
    """Message ids already read or refused by today's reading rules, with which of the two: not to be
    downloaded again."""
    rows = db.execute(
        select(Filing.message_id, Filing.outcome).where(
            Filing.company_id == company_id,
            Filing.reader_version == READER_VERSION,
        )
    )
    return {message_id: outcome for message_id, outcome in rows}


def _filing(
    company_id: uuid.UUID, report: Announcement, outcome: str, fetched_at: datetime
) -> Filing:
    return Filing(
        id=uuid.uuid4(),
        company_id=company_id,
        message_id=report.message_id,
        url=report.url,
        published_at=report.published_at.astimezone(UTC),
        outcome=outcome,
        reader_version=READER_VERSION,
        fetched_at=fetched_at,
    )


def store_refusal(
    db: Session, company_id: uuid.UUID, report: Announcement, *, fetched_at: datetime
) -> None:
    """Remember that this report will not do. Nothing it said is kept."""
    db.add(_filing(company_id, report, REFUSED, fetched_at))
    db.flush()


def filing_for_each_year(db: Session, company_id: uuid.UUID) -> dict[date, Filing]:
    """The report that each year's stored wall lines come from. S503 reads that report's lines."""
    return filings_for_each_year(db, [company_id]).get(company_id, {})


def filings_for_each_year(
    db: Session, company_ids: Collection[uuid.UUID]
) -> dict[uuid.UUID, dict[date, Filing]]:
    """The same for many companies, in two queries (S112). A company with no such year is not in it."""
    sources = {
        (company_id, year, source.removeprefix(_SOURCE))
        for company_id, year, source in db.execute(
            select(
                FinancialFact.company_id, FinancialFact.as_of, FinancialFact.source
            ).where(
                FinancialFact.company_id.in_(company_ids),
                FinancialFact.source.startswith(_SOURCE),
            )
        )
    }
    # Oldest reading first: when newer rules read the same report again, theirs stays.
    read = {
        (filing.company_id, filing.message_id): filing
        for filing in db.scalars(
            select(Filing)
            .where(Filing.company_id.in_(company_ids), Filing.outcome == READ)
            .order_by(Filing.fetched_at, Filing.reader_version)
        )
    }
    found: dict[uuid.UUID, dict[date, Filing]] = {}
    for company_id, year, message in sources:
        if (company_id, message) in read:
            found.setdefault(company_id, {})[year] = read[company_id, message]
    return found


def _write_wall(
    db: Session, company_id: uuid.UUID, statement: Statement, message_id: str
) -> None:
    """One year's wall lines, all of them, in place of those from an older report."""
    db.execute(
        delete(FinancialFact).where(
            FinancialFact.company_id == company_id,
            FinancialFact.as_of == statement.year_end,
            FinancialFact.kind.in_(WALL_KINDS),
        )
    )
    walls = wall_lines(statement.lines, statement.bank_or_insurer)
    db.add_all(
        FinancialFact(
            company_id=company_id,
            kind=kind,
            as_of=statement.year_end,
            value=line.value,
            currency=line.currency,
            source=f"{_SOURCE}{message_id}",
        )
        for kind, line in walls.items()
    )


def store_report(
    db: Session,
    company_id: uuid.UUID,
    report: Announcement,
    *,
    sha256: str,
    statements: Sequence[Statement],
    fetched_at: datetime,
) -> bool:
    """Store a report's lines and refresh the walls of the years it now speaks for. False: it covers no year,
    and is stored as refused."""
    published_on = report.published_at.astimezone(UTC).date()
    years = years_covered(statements, published_on)
    if not years:
        store_refusal(db, company_id, report, fetched_at=fetched_at)
        return False
    covered = {s.year_end: s for s in statements if s.year_end in years}
    current = filing_for_each_year(db, company_id)
    filing = _filing(company_id, report, READ, fetched_at)
    filing.sha256 = sha256
    filing.year_end = years[0]
    filing.currency = covered[years[0]].currency
    db.add(filing)
    db.flush()
    for year, statement in covered.items():
        db.add_all(
            FilingLine(
                filing_id=filing.id,
                year_end=year,
                line=name,
                value=line.value,
                currency=line.currency,
                decimals=line.decimals,
                how=line.how,
            )
            for name, line in statement.lines.items()
            if abs(line.value) < _TOO_BIG  # a sum may pass it: left out is unknown
        )
    # This report first: it also wins over an earlier reading of itself.
    covering = {
        year: [report, *([_announcement(current[year])] if year in current else [])]
        for year in covered
    }
    for year, newest in report_for_each_year(covering).items():
        if newest is report:
            _write_wall(db, company_id, covered[year], report.message_id)
    for year, older in current.items():
        if older.message_id == report.message_id and year not in covered:
            # Newer rules no longer find this year in the same report: unknown, not the old reading.
            empty = Statement(year, None, {}, None)
            _write_wall(db, company_id, empty, report.message_id)
    db.flush()
    return True
