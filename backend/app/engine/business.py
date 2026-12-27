"""The pure rules of a company's business (S323). Names and limits: `tables/businesses_v1.py`."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Literal

from app.engine.tables import businesses_v1 as t

Origin = Literal["picked", "looked_up"]


@dataclass(frozen=True)
class Shown:
    """What a card says. All None and not old: unknown."""

    business: str | None
    origin: Origin | None
    on: date | None
    old: bool


def business_of(received: object) -> str | None:
    """The game's name for what the source sent, on an exact match; else None. The input goes no further."""
    return t.YAHOO_BUSINESSES.get(received) if isinstance(received, str) else None


def due_for_lookup(looked_up_on: date | None, today: date) -> bool:
    return looked_up_on is None or (today - looked_up_on).days > t.LOOK_AGAIN_DAYS


def shown(
    picked: str | None,
    picked_on: date | None,
    looked_up: str | None,
    looked_up_on: date | None,
    today: date,
) -> Shown:
    """His pick beats any lookup and never grows old."""
    if picked is not None:
        return Shown(picked, "picked", picked_on, False)
    if looked_up is None or looked_up_on is None:
        return Shown(None, None, None, False)
    old = (today - looked_up_on).days > t.OLD_AFTER_DAYS
    return Shown(looked_up, "looked_up", looked_up_on, old)
