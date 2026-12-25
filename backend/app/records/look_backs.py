"""Store and read the look backs (S108-T2, plan decisions 4 and 5).

One row per why and seal. The day's own answer may be replaced that day; after that it stays. The caller owns the
transaction: `answer` flushes, never commits, and the page it opens is in the same one (S108-AC7). If two devices
answer at once the flush raises IntegrityError; the caller rolls back and runs it again. Nothing here logs.
"""

from __future__ import annotations

import uuid
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date
from typing import Literal, get_args

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.tables.look_back_v1 import LOOK_BACK_RULES_VERSION, Seal
from app.engine.world_rules.look_back_v1 import due
from app.models.book import LookBack
from app.models.whys import Why
from app.records.book import open_page
from app.records.whys import current_whys

Choice = Literal["stands", "broke", "too_soon"]
CHOICES: tuple[Choice, ...] = get_args(Choice)
Refusal = Literal["not_found", "closed", "not_due"]


@dataclass(frozen=True)
class Answered:
    answered_on: date
    opened: bool  # this answer opened the Book's page "Look back"


def answered_seals(
    session: Session, why_ids: Iterable[uuid.UUID]
) -> dict[uuid.UUID, set[str]]:
    """Why id to the seals answered for it, in one query. A why with none is absent."""
    out: dict[uuid.UUID, set[str]] = {}
    ids = list(why_ids)
    if ids:
        for row in session.scalars(select(LookBack).where(LookBack.why_id.in_(ids))):
            out.setdefault(row.why_id, set()).add(row.seal)
    return out


def answer(
    session: Session, why_id: uuid.UUID, seal: Seal, choice: Choice, today: date
) -> Answered | Refusal:
    """Keep one answer, or say why not. A refusal changes nothing."""
    why = session.get(Why, why_id)
    if why is None:
        return "not_found"
    if current_whys(session, [why.company_id])[why.company_id].id != why.id:
        return "closed"
    rows = {
        r.seal: r
        for r in session.scalars(select(LookBack).where(LookBack.why_id == why.id))
    }
    kept = rows.get(seal)
    if kept is not None:
        if kept.answered_on != today:
            return "closed"
        kept.choice = choice
        session.flush()
        return Answered(answered_on=today, opened=False)
    if due(why.written_on, today, rows.keys()) != seal:
        return "not_due"
    session.add(
        LookBack(
            why_id=why.id,
            seal=seal,
            choice=choice,
            answered_on=today,
            rule_version=LOOK_BACK_RULES_VERSION,
        )
    )
    _, opened = open_page(session, "look_back", today)
    session.flush()
    return Answered(answered_on=today, opened=opened)
