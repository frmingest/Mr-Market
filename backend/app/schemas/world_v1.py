"""The world answer, shape v1 (S401, plan "API contracts").

Every fact is one of two honest forms and a validator refuses anything else
(constitution rule 2):

- known: a value, its `source` and its `as_of` (the stored date, never the request time);
- fog: no value, or a fog word ("unknown", "unsurveyed", "not_applicable", "masked",
  "asleep"), with a plain `reason`.

A known fact may also carry a `reason` line (the wall's deciding number). Amounts are
decimal strings, never floats. Models forbid extra keys.
"""

from __future__ import annotations

from datetime import date
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, model_validator

# Words a value may hold while the fact is still fog: they need a reason, not a source.
FOG_WORDS = frozenset({"unknown", "unsurveyed", "not_applicable", "masked", "asleep"})

Mode = Literal["real", "sample"]

# S501's six mood values (tables/mood_v1.MOOD_VALUES). Masked and Asleep are fog words.
MoodValue = Literal["gloomy", "glum", "cheery", "giddy", "masked", "asleep"]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _check_known(source: str | None, as_of: date | None) -> None:
    if not source:
        raise ValueError("a known fact has a source")
    if as_of is None:
        raise ValueError("a known fact has an as-of date")


def _check_fog(reason: str | None) -> None:
    if not reason:
        raise ValueError("an unknown fact has a reason")


class Fact(_Model):
    """A word-valued fact: size, wall or mood."""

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
            _check_fog(self.reason)
        else:
            _check_known(self.source, self.as_of)
        return self


class MoodFact(Fact):
    """Mr Market's mood: one of the six values. The four moods are known; Masked and Asleep are fog."""

    value: MoodValue


class MoneyFact(_Model):
    """An amount (decimal string) and its currency."""

    amount: str | None
    currency: str | None = None
    reason: str | None = None
    source: str | None = None
    as_of: date | None = None

    def is_fog(self) -> bool:
        return self.amount is None

    @model_validator(mode="after")
    def _honest(self) -> Self:
        if self.amount is None:
            _check_fog(self.reason)
        else:
            _check_known(self.source, self.as_of)
            if not self.currency:
                raise ValueError("a known amount has a currency")
        return self


class RangeFact(_Model):
    """A worth range: low, middle and high all stored, or none of them."""

    low: str | None
    middle: str | None
    high: str | None
    currency: str | None = None
    reason: str | None = None
    source: str | None = None
    as_of: date | None = None

    def is_fog(self) -> bool:
        return self.low is None and self.middle is None and self.high is None

    @model_validator(mode="after")
    def _honest(self) -> Self:
        parts = (self.low, self.middle, self.high)
        if self.is_fog():
            _check_fog(self.reason)
        elif any(p is None for p in parts):
            raise ValueError("a worth range has low, middle and high, or none")
        else:
            _check_known(self.source, self.as_of)
            if not self.currency:
                raise ValueError("a known range has a currency")
        return self


class Place(_Model):
    id: str
    name: str
    state: Literal["open", "later"]
    reason: str | None = None

    @model_validator(mode="after")
    def _later_has_reason(self) -> Self:
        if self.state == "later" and not self.reason:
            raise ValueError("a later place has a reason")
        if self.state == "open" and self.reason is not None:
            raise ValueError("an open place has no reason")
        return self


class RulesVersion(_Model):
    world_rules: str
    mood: str  # S501's mood rule version


class Tower(_Model):
    id: str  # the company
    name: str
    size: Fact
    wall: Fact
    mood: MoodFact
    worth_range: RangeFact
    price: MoneyFact


class WorldStateV1(_Model):
    rules_version: RulesVersion
    as_of: date | None  # the newest fact; None when there is none
    mode: Mode
    places: list[Place]
    towers: list[Tower]
    note: str
