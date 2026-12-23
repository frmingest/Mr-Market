"""Look back rule v1: which look back, if any, a current why is due on a day (S108-AC1).

Provenance (constitution rules 3 and 9): `specs/108-book-of-wisdom/plan.md`, decision 1. The months are in
`engine/tables/look_back_v1.py`.

Pure: days and answered seals in, one seal or None out. No clock, no database, and no price (ET-14, rule 3).
Frozen with its table once S108-T2 stores a seal. A change is `look_back_v2.py`, never an edit here.
"""

from __future__ import annotations

from calendar import monthrange
from collections.abc import Collection
from datetime import date

from app.engine.tables.look_back_v1 import SEAL_MONTHS, Seal


def add_months(day: date, months: int) -> date:
    """The same day of the month, `months` later. A day that month lacks becomes its last day."""
    year, month0 = divmod(day.year * 12 + day.month - 1 + months, 12)
    return date(year, month0 + 1, min(day.day, monthrange(year, month0 + 1)[1]))


def due(written_on: date, today: date, answered: Collection[str]) -> Seal | None:
    """The look back due today for a why written on `written_on`, given the seals already answered for that why.

    Both seals count from the why's own day. Once the twelve-month day comes the six-month one is over, answered
    or not. After the twelve-month one is answered nothing is due again, even if the clock goes back.
    """
    for seal, months in SEAL_MONTHS:
        if seal in answered:
            return None
        if today >= add_months(written_on, months):
            return seal
    return None
