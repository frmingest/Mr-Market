"""The towers' marks, shape v1 (S112-T2, plan "API contracts").

A known record has its numbers and no reason; any other has a reason and no numbers, never a made-up 0
(constitution rule 2).
"""

from __future__ import annotations

from datetime import date
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, model_validator

Tier = Literal["strong", "mixed", "thin", "unknown", "not_applicable"]
Reason = Literal[
    "fund",
    "no_report",
    "too_old",
    "newest_unclear",
    "class_unknown",
    "bank",
    "too_few_years",
    "year_missing_or_twice",
    "two_currencies",
    "figure_missing",
    "no_money",
    "tax_unclear",
]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class ReportMarkV1(_Model):
    published_on: date  # the newest read report's day, in Oslo
    new: bool  # published 0 to 30 days before `as_of`: a raven


class ReturnsMarkV1(_Model):
    tier: Tier
    good_years: int | None
    years: int | None
    hurdle: str | None  # a fraction as a decimal string: "0.10" is 10% a year
    reason: Reason | None
    year_end: date | None  # the newest filed year

    @model_validator(mode="after")
    def _numbers_or_a_reason(self) -> Self:
        numbers = (self.good_years, self.years, self.hurdle)
        if self.tier in ("strong", "mixed", "thin"):
            right = None not in numbers and self.reason is None
        else:
            never = self.reason in ("fund", "bank")
            right = numbers == (None, None, None) and self.reason is not None
            right = right and never == (self.tier == "not_applicable")
        if not right:
            raise ValueError("a record has its numbers or its reason")
        return self


class TowerMarkV1(_Model):
    id: str
    report: ReportMarkV1 | None  # None: no report of it is read
    returns: ReturnsMarkV1


class MarksV1(_Model):
    rules_version: Literal["returns_record_v1"]
    as_of: date  # the day both rules judged on
    towers: list[TowerMarkV1]
