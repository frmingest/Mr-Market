"""The nightly frame, shape v1 (S403, plan decision 3).

One night's snapshot of every tower: the day, the rule versions, and one entry per tower with
six facts. Each fact is one of two honest forms, and a validator refuses anything else
(constitution rule 2):

- known: a value, its `source` and its `as_of`, and no reason line (a wall's deciding number
  never reaches a frame);
- fog: no value, or a fog word ("unknown", "unsurveyed", "not_applicable", "masked",
  "asleep"), with a plain `reason`.

No price, amount, worth range, size, quantity, currency or name (S403-AC2).

Provenance (constitution rule 3): the fact models are copied from `app/schemas/world_v1.py`
(S401), not imported, so a later edit there cannot change a stored shape. Frozen in
`.claude/frozen-versions.sha256` before the first frame is stored. A change is `frame_v2.py`.
"""

from __future__ import annotations

from datetime import date
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, model_validator

FRAME_VERSION: Literal["frame_v1"] = "frame_v1"

FOG_WORDS = frozenset({"unknown", "unsurveyed", "not_applicable", "masked", "asleep"})

MoodValue = Literal["gloomy", "glum", "cheery", "giddy", "masked", "asleep"]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class FrameFact(_Model):
    """One fact of a tower on one night: known (value, source, as-of) or fog (reason)."""

    value: str | None
    reason: str | None = None
    source: str | None = None
    as_of: date | None = None

    def is_fog(self) -> bool:
        return self.value is None or self.value in FOG_WORDS

    def is_known(self) -> bool:
        return not self.is_fog()

    @model_validator(mode="after")
    def _honest(self) -> Self:
        if self.is_fog():
            if not self.reason:
                raise ValueError("an unknown fact has a reason")
        else:
            if not self.source:
                raise ValueError("a known fact has a source")
            if self.as_of is None:
                raise ValueError("a known fact has an as-of date")
            if self.reason is not None:
                raise ValueError("a known fact keeps no reason line")
        return self


class FrameMood(FrameFact):
    """Mr Market's mood that night. The four moods are known; Masked and Asleep are fog."""

    value: MoodValue


class FrameRules(_Model):
    world_rules: str
    mood: str


class FrameEntry(_Model):
    tower: str  # the company id
    mood: FrameMood
    wall: FrameFact
    statement_date: FrameFact  # the wall's statement as-of, ISO date
    returns_record: FrameFact  # S505's tier
    thesis_flag: FrameFact  # S104
    analysis_date: FrameFact  # a later analysis spec


class FrameV1(_Model):
    frame_version: Literal["frame_v1"]
    day: date
    rules_version: FrameRules
    entries: list[FrameEntry]
