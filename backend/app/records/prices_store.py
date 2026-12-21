"""Insert-once store for prices and exchange rates (S405-T2, plan decision 8).

A stored price is what the source said: never updated, never copied forward. A row whose key already
exists is left as it is and counted. A price in a currency other than the file's is stored as nothing
and counted (a mismatch, AC6); a missing price currency is a mismatch too. Numbers go through the pure
checks of `facts/market/close_batch.py` again here, so no caller can store a NaN, 0 or a bad rate.
The caller commits.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.facts.market.close_batch import (
    Close,
    clean_price,
    clean_rate,
    currency_matches,
)
from app.models.prices import FxRate
from app.models.world_facts import PricePoint


@dataclass(frozen=True)
class PriceItem:
    company_id: uuid.UUID
    file_currency: str | None
    close: Close


@dataclass
class StoreCounts:
    inserted: int = 0
    existed: int = 0
    currency_mismatch: int = 0
    refused: int = 0


def store_prices(
    db: Session, items: list[PriceItem], *, source: str, fetched_at: datetime
) -> StoreCounts:
    counts = StoreCounts()
    for it in items:
        c = it.close
        if not currency_matches(c.currency, it.file_currency):
            counts.currency_mismatch += 1
            continue
        value = clean_price(c.value)
        if value is None or c.currency is None:
            counts.refused += 1
            continue
        found = db.scalar(
            select(PricePoint.id).where(
                PricePoint.company_id == it.company_id,
                PricePoint.as_of == c.trading_date,
            )
        )
        if found is not None:
            counts.existed += 1
            continue
        db.add(
            PricePoint(
                company_id=it.company_id,
                as_of=c.trading_date,
                value=value,
                currency=c.currency,
                source=source,
                fetched_at=fetched_at,
            )
        )
        db.flush()
        counts.inserted += 1
    return counts


def store_rate(
    db: Session,
    as_of: date,
    base: str,
    quote: str,
    rate: Decimal,
    source: str,
    fetched_at: datetime,
) -> bool:
    """True if a row was added; False if the (date, pair) exists or the rate is refused."""
    clean = clean_rate(rate, base, quote)
    if clean is None:
        return False
    found = db.scalar(
        select(FxRate.id).where(
            FxRate.as_of == as_of, FxRate.base == base, FxRate.quote == quote
        )
    )
    if found is not None:
        return False
    db.add(
        FxRate(
            as_of=as_of,
            base=base,
            quote=quote,
            rate=clean,
            source=source,
            fetched_at=fetched_at,
        )
    )
    db.flush()
    return True
