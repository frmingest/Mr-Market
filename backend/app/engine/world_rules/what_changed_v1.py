"""What changed v1: the right answer to S105's card, judged from two nightly frame entries.

Provenance: `specs/105-what-changed/plan.md`, decisions 1 to 3, and the spec's S105-AC1 to AC4.

Pure: two `frame_v1` entries (or None) in, one `Judgement` out. No clock, no database, no price:
frames hold none (S403-AC2), and nothing later than the two nights is read (S105-AC6).

- `counts`: S501's frozen `counts_as_change` on the two moods; a fog mood counts as no mood.
- `right`, checked in this order:
  1. "fog" ("Can't tell yet") when an entry is missing, the wall is fog in either night, or the returns
     record is fog in one night only (S105-AC4).
  2. "business" when any fact differs: wall, returns record, statement date (a new report), thesis flag,
     analysis date. Fog against known differs; fog in both nights is equal (S105-AC3).
  3. "price" otherwise ("Only the price").
- `changed`: the first differing fact in that order, with its new word (None when fog); only for "business".

Not frozen yet: nothing stores its result. The spec that first stores one (S102) freezes it, or a v2.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from app.engine.world_rules.mood_change_v1 import counts_as_change
from app.schemas.frame_v1 import FrameEntry, FrameFact

WHAT_CHANGED_RULES_VERSION = "what_changed_v1"

Right = Literal["price", "business", "fog"]
FactKey = Literal[
    "wall", "returns_record", "statement_date", "thesis_flag", "analysis_date"
]

FACT_ORDER: tuple[FactKey, ...] = (
    "wall",
    "returns_record",
    "statement_date",
    "thesis_flag",
    "analysis_date",
)


@dataclass(frozen=True)
class Changed:
    fact: FactKey
    value: str | None  # the new night's word; None when it is fog


@dataclass(frozen=True)
class Judgement:
    counts: bool
    right: Right
    changed: Changed | None


def _mood(entry: FrameEntry | None) -> str | None:
    if entry is None or entry.mood.is_fog():
        return None
    return entry.mood.value


def _differs(last: FrameFact, today: FrameFact) -> bool:
    if last.is_fog() and today.is_fog():
        return False
    if last.is_fog() != today.is_fog():
        return True
    return last.value != today.value


def _right(
    last: FrameEntry | None, today: FrameEntry | None
) -> tuple[Right, Changed | None]:
    if last is None or today is None:
        return "fog", None
    if last.wall.is_fog() or today.wall.is_fog():
        return "fog", None
    if last.returns_record.is_fog() != today.returns_record.is_fog():
        return "fog", None
    for key in FACT_ORDER:
        before: FrameFact = getattr(last, key)
        after: FrameFact = getattr(today, key)
        if _differs(before, after):
            return "business", Changed(key, None if after.is_fog() else after.value)
    return "price", None


def judge(last: FrameEntry | None, today: FrameEntry | None) -> Judgement:
    """The owner's last look against today, for one tower."""
    right, changed = _right(last, today)
    return Judgement(
        counts=counts_as_change(_mood(last), _mood(today)), right=right, changed=changed
    )
