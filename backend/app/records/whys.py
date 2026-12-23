"""Store and read the owner's whys (S104-T2, plan decision 2). Insert only: nothing here updates or deletes.

The current why is the newest `written_at` per company, ties by id. The caller (the route) owns the
transaction: `pin` flushes, never commits. Nothing here logs.
"""

from __future__ import annotations

import uuid
from collections.abc import Iterable
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.facts.market.oslo_clock import oslo_time
from app.models.whys import Why
from app.records.why_text import WhyLines
from app.schemas.world_v1 import Fact


def _utc(at: datetime) -> datetime:
    return at.replace(tzinfo=UTC) if at.tzinfo is None else at.astimezone(UTC)


def current_whys(
    session: Session, company_ids: Iterable[uuid.UUID]
) -> dict[uuid.UUID, Why]:
    """Company id to its current why, in one query. A company with none is absent."""
    ids = list(company_ids)
    out: dict[uuid.UUID, Why] = {}
    if not ids:
        return out
    for row in session.scalars(
        select(Why)
        .where(Why.company_id.in_(ids))
        .order_by(Why.company_id, Why.written_at.desc(), Why.id.desc())
    ):
        out.setdefault(row.company_id, row)
    return out


def _after_the_last(session: Session, company_id: uuid.UUID, now: datetime) -> datetime:
    """`now`, or a microsecond past the newest why when the clock stood still or went back (S104-AC5)."""
    last = current_whys(session, [company_id]).get(company_id)
    if last is None:
        return now
    return max(now, _utc(last.written_at) + timedelta(microseconds=1))


def pin(
    session: Session,
    company_id: uuid.UUID,
    lines: WhyLines,
    wall: Fact,
    world_rules: str,
    now: datetime,
) -> Why:
    """Insert one why with the wall of this moment. Earlier whys stay as they are."""
    if wall.value is None:  # the build always gives a word; never store a made-up one
        raise ValueError("wall_missing")
    now = _utc(now)
    row = Why(
        company_id=company_id,
        why=lines.why,
        wrong_if=lines.wrong_if,
        written_on=oslo_time(now).date(),
        written_at=_after_the_last(session, company_id, now),
        wall_value=wall.value,
        wall_reason=wall.reason,
        wall_source=wall.source,
        wall_as_of=wall.as_of,
        world_rules=world_rules,
    )
    session.add(row)
    session.flush()
    return row
