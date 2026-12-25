"""The whys answer and its request, shape v1 (S104-T2, plan "API contracts"), and a look back (S108-T2).

The two lines are the owner's private words: they are left out of every `repr`, and a validation error hides its
input, so neither a log line nor a traceback can carry them (S104-AC7). `wall_then` is the world answer's own
`Fact`, so a stored wall that is neither known nor honest fog is refused on the way out (constitution rule 2).
"""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.engine.tables.look_back_v1 import Seal
from app.records.look_backs import Choice
from app.schemas.world_v1 import Fact

WhyError = Literal[
    "not_held",
    "too_big",
    "not_valid",
    "why_empty",
    "why_long",
    "wrong_if_empty",
    "wrong_if_long",
]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class NewWhyV1(_Model):
    """What the browser sends. No wall and no day: the server takes both itself (S104-AC4)."""

    company: str
    why: str = Field(repr=False)
    wrong_if: str = Field(repr=False)


class WhyV1(_Model):
    id: str
    company: str
    why: str = Field(repr=False)
    wrong_if: str = Field(repr=False)
    written_on: date  # the Oslo day
    wall_then: Fact
    world_rules: str
    due: Seal | None  # the look back due on `as_of`, judged by the server (S108-AC1)


class WhysV1(_Model):
    """The current why of each company held now, in the towers' order."""

    whys: list[WhyV1]
    rules_version: str  # the look back rule that judged every `due`
    as_of: date  # the Oslo day it was judged for


class WhyRefusedV1(_Model):
    """A refusal is a code only, never the text."""

    error: WhyError


LookBackError = Literal["not_found", "closed", "not_due", "too_big", "not_valid"]


class NewLookBackV1(_Model):
    """What the browser sends: which seal, and one of the three answers. No day: the server takes it."""

    seal: Seal
    choice: Choice = Field(repr=False)


class LookBackV1(_Model):
    answered_on: date
    opened: bool  # true only for the answer that opened the Book's page (S108-AC7)


class LookBackRefusedV1(_Model):
    error: LookBackError
