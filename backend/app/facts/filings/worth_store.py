"""What the worth rule reads from the store, and the one row a company it writes back a run day (S503-T3).

The years come from the report that speaks for each of them (S407's `filing_for_each_year`), lines never
mixed. A year whose balance sheet is unclear goes in without lines: leaving it out would let the rule read
it as never filed. Price is not read here (S503-AC5). The caller commits.
"""

from __future__ import annotations

import uuid
from collections.abc import Collection
from datetime import UTC, date
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.engine.tables import worth_v1
from app.engine.world_rules.worth_for_v1 import ReportedYear, WorthResult
from app.facts.filings.store import filings_for_each_year
from app.models.filings import Filing, FilingLine
from app.models.world_facts import FinancialFact, WorthRange

RULE_VERSION = worth_v1.__name__.rpartition(".")[2]
SOURCE = "yearly reports on Newsweb, splits from Yahoo"
_TOO_BIG = Decimal(10) ** 18  # `Numeric(28, 10)` holds 18 digits before the point


def filed_years(db: Session, company_id: uuid.UUID) -> list[ReportedYear]:
    """Every stored year of one company, oldest first."""
    return filed_years_of(db, [company_id]).get(company_id, [])


def filed_years_of(
    db: Session, company_ids: Collection[uuid.UUID]
) -> dict[uuid.UUID, list[ReportedYear]]:
    """The same for many companies, in a fixed handful of queries (S112). One with no year is not in it."""
    filings = filings_for_each_year(db, company_ids)
    lines: dict[tuple[uuid.UUID, date], dict[str, FilingLine]] = {}
    for line in db.scalars(
        select(FilingLine).where(
            FilingLine.filing_id.in_(
                {f.id for years in filings.values() for f in years.values()}
            )
        )
    ):
        lines.setdefault((line.filing_id, line.year_end), {})[line.line] = line
    classes = {
        (company_id, year_end): value
        for company_id, year_end, value in db.execute(
            select(
                FinancialFact.company_id, FinancialFact.as_of, FinancialFact.value
            ).where(
                FinancialFact.company_id.in_(company_ids),
                FinancialFact.kind == "bank_or_insurer",
            )
        )
    }
    return {
        company_id: [
            _reported_year(
                filing,
                year_end,
                lines.get((filing.id, year_end), {}),
                classes.get((company_id, year_end)),
            )
            for year_end, filing in sorted(of_it.items())
        ]
        for company_id, of_it in filings.items()
    }


def _reported_year(
    filing: Filing,
    year_end: date,
    filed: dict[str, FilingLine],
    classed: Decimal | None,
) -> ReportedYear:
    # A year's currency is that of its total assets (S407's `read_statement`).
    assets = filed.get("total_assets")
    published = filing.published_at
    if published.tzinfo is not None:  # SQLite gives UTC back without its zone
        published = published.astimezone(UTC)
    return ReportedYear(
        year_end=year_end,
        published_on=published.date(),
        currency=assets.currency if assets else None,
        lines=filed if assets else {},
        bank_or_insurer=_yes_or_no(classed),
    )


def _yes_or_no(value: Decimal | None) -> bool | None:
    return bool(value) if value in (Decimal(0), Decimal(1)) else None


def worth_currencies(db: Session, company_ids: Collection[uuid.UUID]) -> set[str]:
    """The currencies of these companies' newest worth ranges. A newest row with a reason has none."""
    newest = (
        select(WorthRange.company_id, func.max(WorthRange.as_of).label("as_of"))
        .where(WorthRange.company_id.in_(company_ids))
        .group_by(WorthRange.company_id)
        .subquery()
    )
    rows = db.scalars(
        select(WorthRange.currency).join(
            newest,
            (WorthRange.company_id == newest.c.company_id)
            & (WorthRange.as_of == newest.c.as_of),
        )
    )
    return {currency for currency in rows if currency}


def store_worth(
    db: Session, company_id: uuid.UUID, result: WorthResult, run_day: date
) -> bool:
    """One row for the run day: a range, or the reason for none. False: the day has its row already."""
    already = select(WorthRange.id).where(
        WorthRange.company_id == company_id, WorthRange.as_of == run_day
    )
    if db.scalar(already) is not None:
        return False
    worth = result.worth
    if worth is not None and not worth.high < _TOO_BIG:
        raise ValueError("a worth too big to store")
    db.add(
        WorthRange(
            company_id=company_id,
            as_of=run_day,
            low=worth.low if worth else None,
            middle=worth.middle if worth else None,
            high=worth.high if worth else None,
            currency=result.currency if worth else None,
            reason=result.reason,
            year_end=result.year_end,
            split_factor=result.split_factor if worth else None,
            source=SOURCE,
            rule_version=RULE_VERSION,
        )
    )
    db.flush()
    return True
