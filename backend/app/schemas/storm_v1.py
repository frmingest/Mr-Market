"""The storm answer, shape v1 (S111-T1, plan "API contracts").

A tower has its price and the three storm prices, or nulls and a reason, never a mix and never a made-up 0
(constitution rule 2). No total, worth or rank (S111-AC7).
"""

from __future__ import annotations

from datetime import date
from typing import Self

from pydantic import BaseModel, ConfigDict, model_validator


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class StormTowerV1(_Model):
    id: str
    currency: str | None
    price: str | None  # every stored place, at least two
    as_of: date | None  # the price's day
    after: list[str] | None  # one storm price for each of `falls`, in that order
    reason: str | None  # why there is no price

    @model_validator(mode="after")
    def _priced_or_said(self) -> Self:
        parts = (self.currency, self.price, self.as_of, self.after)
        if self.reason is None:
            if any(p is None for p in parts):
                raise ValueError("a priced tower has all its parts")
        elif any(p is not None for p in parts):
            raise ValueError("an unpriced tower has only its reason")
        return self


class StormV1(_Model):
    """Every tower, in the world's order."""

    rules_version: str
    as_of: date  # the day the prices were judged on
    falls: list[str]
    towers: list[StormTowerV1]
