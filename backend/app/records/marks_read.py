"""The held companies' marks, from the stored reports (S112-T2, plan decisions 4 to 6). Writes nothing, asks nobody.

A fixed handful of queries, never one for each company. The newest report read is the newest announcement
whose outcome is read; which report speaks for a year is S407's one rule.
"""

from __future__ import annotations

import uuid
from collections.abc import Collection
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.tables import returns_record_v1 as t
from app.engine.world_rules.returns_record_v1 import (
    ReturnsRecord,
    oslo_day,
    report_is_new,
    returns_record,
)
from app.facts.filings.store import READ
from app.facts.filings.worth_store import filed_years_of
from app.models.filings import Filing
from app.models.world_facts import Company
from app.schemas.marks_v1 import MarksV1, ReportMarkV1, ReturnsMarkV1, TowerMarkV1
from app.world.gather import held_quantities


def _held(session: Session) -> list[Company]:
    ids = list(held_quantities(session))
    companies = session.scalars(select(Company).where(Company.id.in_(ids)))
    return sorted(companies, key=lambda c: (c.name.casefold(), str(c.id)))


def _newest_read(
    session: Session, company_ids: Collection[uuid.UUID]
) -> dict[uuid.UUID, datetime]:
    """When the newest read report of each company was published. A company with none is not in it."""
    newest: dict[uuid.UUID, datetime] = {}
    for company_id, published_at in session.execute(
        select(Filing.company_id, Filing.published_at)
        .where(Filing.company_id.in_(company_ids), Filing.outcome == READ)
        .order_by(Filing.published_at)
    ):
        newest[company_id] = published_at
    return newest


def _report(published_at: datetime | None, today: date) -> ReportMarkV1 | None:
    if published_at is None:
        return None
    day = oslo_day(published_at)
    return ReportMarkV1(published_on=day, new=report_is_new(day, today))


def _returns(record: ReturnsRecord) -> ReturnsMarkV1:
    hurdle = None if record.hurdle is None else format(record.hurdle, "f")
    return ReturnsMarkV1.model_validate({**vars(record), "hurdle": hurdle})


def read_marks(session: Session, today: date) -> MarksV1:
    """Every held company in name order, with its report day and its returns record."""
    companies = _held(session)
    ids = [c.id for c in companies]
    newest, filed = _newest_read(session, ids), filed_years_of(session, ids)
    towers = [
        TowerMarkV1(
            id=str(c.id),
            report=_report(newest.get(c.id), today),
            returns=_returns(
                returns_record(
                    filed.get(c.id, []),
                    instrument_type=c.instrument_type,
                    sector=c.sector,
                    today=today,
                )
            ),
        )
        for c in companies
    ]
    return MarksV1(rules_version=t.RULES_VERSION, as_of=today, towers=towers)
