"""The "What changed?" answer, shape v1 (S105 plan decision 5 and "API contracts").

One card per tower whose mood change counts (S501-AC23), judged by `what_changed_v1` from two stored frames:
the tower id, both moods, the right answer and the first changed fact. No name, price or amount.
Not frozen: nothing stores it. Models forbid extra keys.
"""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ChangedFact(_Model):
    fact: Literal[
        "wall", "returns_record", "statement_date", "thesis_flag", "analysis_date"
    ]
    value: str | None  # the newer night's word; None when it is fog


class WhatChangedCard(_Model):
    tower: str  # the company id
    was: Literal["gloomy", "glum", "cheery", "giddy"]
    now: Literal["gloomy", "giddy"]
    right: Literal["price", "business", "fog"]
    changed: ChangedFact | None


class WhatChangedV1(_Model):
    today: date | None  # the newest stored night; None when there is none
    since: date | None  # the owner's last look, as asked
    cards: list[WhatChangedCard]
