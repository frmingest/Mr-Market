"""The sample town: input models and the reader (S402, plan decisions 2, 8 and 9).

Inputs only: companies, quantities, prices, statement lines, worth ranges, the written
as-of, a `provenance` line and the reason each "later" place is later. No answer, no note,
no places: S401's build judges these with the same rules as real holdings. Every amount is
a string (never a float) and every name is on `docs/compliance/made-up-names.txt`.

S401's input reader imports these models. The file is `fixtures/sample_town_v1.json`; a
later change is `sample_town_v2.json`, never an edit (constitution rule 3, ET-12).
"""

from __future__ import annotations

import json
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Annotated, Any

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, model_validator

TOWN_FILE = Path(__file__).resolve().parent / "fixtures" / "sample_town_v1.json"


def _amount(value: Any) -> Decimal:
    """An amount is a string holding a finite number. A JSON number is refused."""
    if not isinstance(value, str):
        raise ValueError("an amount is a string, not a number")  # noqa: TRY004  (pydantic only turns ValueError into a ValidationError)
    try:
        number = Decimal(value)
    except InvalidOperation as error:
        raise ValueError("not a number") from error
    if not number.is_finite():
        raise ValueError("an amount is finite")
    return number


Amount = Annotated[Decimal, BeforeValidator(_amount)]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class MoneyIn(_Strict):
    value: Amount
    currency: str


class StatementIn(_Strict):
    as_of: date
    currency: str
    net_debt: MoneyIn | None = None
    ebitda: MoneyIn | None = None
    interest_cover: Amount | None = None
    no_interest_paid: bool = False
    equity: MoneyIn | None = None
    total_assets: MoneyIn | None = None
    bank_or_insurer: bool | None = None  # from the report (S407); None: unclear


class PositionIn(_Strict):
    quantity: Amount
    price: Amount | None = None  # None: no price stored
    currency: str
    price_date: date | None = None  # None: the price date is not stored


class WorthRangeIn(_Strict):
    low: Amount
    middle: Amount
    high: Amount
    currency: str
    as_of: date
    rule_version: str | None = None  # the worth rule that made it (S503)


class CompanyIn(_Strict):
    id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    ticker: str = Field(min_length=1)
    sector: str | None = None  # None: sector not stored
    instrument_type: str | None  # None: type unknown, never "stock"
    statement: StatementIn | None = None  # None: no statement stored
    position: PositionIn
    worth_range: WorthRangeIn | None = None  # None: no worth range
    no_worth_reason: str | None = None  # the stored reason for none (S503)


class SampleTown(_Strict):
    version: str
    provenance: str = Field(min_length=1)
    as_of: date
    places_later: dict[str, str]
    companies: tuple[CompanyIn, ...]

    @model_validator(mode="after")
    def _one_of_each(self) -> SampleTown:
        ids = [c.id for c in self.companies]
        if len(set(ids)) != len(ids):
            raise ValueError("a company id is used twice")
        if not self.places_later or not all(self.places_later.values()):
            raise ValueError("at least one place is later, each with a reason")
        return self


def load_sample_town(path: Path = TOWN_FILE) -> SampleTown:
    """Read and validate the town file. Raises `ValidationError` on a broken file."""
    return SampleTown.model_validate(json.loads(path.read_text(encoding="utf-8")))
