"""What the Genie's panel is told of the held companies (S408-T6; S408-AC2, S408-AC5). Reads only."""

from __future__ import annotations

from datetime import date
from typing import Literal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.genie import WAITING, GenieReading, Reason, State
from app.records.genie import can_be_studied
from app.records.library import Shelf
from app.records.library_read import read_places

# What the panel makes of a company (S408-AC2), and its reason code.
PanelState = Literal["can", "cannot", "current", "asked", "running", "failed"]
Cannot = Literal[
    "not_read", "refused", "not_oslo", "fund", "exchange_unknown", "too_old"
]


def panel_state(
    shelf: Shelf, state: State | None, reason: Reason | None, current: bool
) -> tuple[PanelState, Cannot | Reason | None]:
    """The first that fits: waiting, cannot, current, failed, can."""
    if state == "asked" or state == "running":
        return state, None
    if not can_be_studied(shelf):
        return "cannot", "too_old" if shelf.state == "read" else shelf.state
    if current:
        return "current", None
    if state == "failed":
        return "failed", reason
    return "can", None


def any_waiting(db: Session, today: date) -> bool:
    """A held company has a wish asked or at work."""
    held = [p.company.id for p in read_places(db, today)]
    return (
        db.scalar(
            select(GenieReading.id)
            .where(GenieReading.company_id.in_(held), GenieReading.state.in_(WAITING))
            .limit(1)
        )
        is not None
    )
