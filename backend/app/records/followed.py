"""Read, add and stop follows (S109-T1 and T2, plan decisions 1, 2, 3 and 8). The caller owns the transaction; nothing here logs.

Whether a followed company is held is judged at read time, by equal price symbol: an upload matches companies by
ISIN or ticker, so it may have made a second row for the same company (S109-AC10).
"""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.facts.market.close_batch import Close
from app.facts.market.company_search import CompanyListing
from app.facts.market.yahoo_symbol import Market
from app.models.followed import Followed
from app.models.world_facts import Company, PricePoint
from app.records.prices_store import PriceItem, store_prices
from app.world.gather import held_quantities

MOST_FOLLOWED = 12
Refusal = Literal["held", "followed", "full"]
# The words `yahoo_symbol.market` reads back as this market.
EXCHANGE_WORD: dict[Market, str] = {"Oslo": "OSLO", "US": "US"}
_CURRENCY = re.compile(r"[A-Z]{3}")


@dataclass(frozen=True)
class FollowedRow:
    follow: Followed
    company: Company
    price: PricePoint | None  # the newest stored close; None: none stored
    held: bool


def _held(session: Session) -> tuple[list[object], set[str]]:
    """The ids of the companies held now, and the price symbols among them that are known."""
    ids = list(held_quantities(session))
    symbols = session.scalars(select(Company.price_symbol).where(Company.id.in_(ids)))
    return ids, {s for s in symbols if s is not None}


def read_followed(session: Session) -> list[FollowedRow]:
    """Every followed company in name order, in a fixed handful of selects (never one per company)."""
    found = session.execute(
        select(Followed, Company).join(Company, Company.id == Followed.company_id)
    ).all()
    if not found:
        return []
    ids = [company.id for _, company in found]
    newest: dict[uuid.UUID, PricePoint] = {}
    for point in session.scalars(
        select(PricePoint)
        .where(PricePoint.company_id.in_(ids))
        .order_by(PricePoint.as_of.desc(), PricePoint.id)
    ):
        newest.setdefault(point.company_id, point)
    held_ids, held_symbols = _held(session)
    rows = [
        FollowedRow(
            follow,
            company,
            newest.get(company.id),
            company.id in held_ids or company.price_symbol in held_symbols,
        )
        for follow, company in found
    ]
    return sorted(rows, key=lambda r: (r.company.name.casefold(), str(r.follow.id)))


def stop_following(session: Session, follow_id: uuid.UUID) -> bool:
    """Delete one follow. The company and its stored prices stay (S109-AC6). False: no such follow."""
    row = session.get(Followed, follow_id)
    if row is None:
        return False
    session.delete(row)
    session.flush()
    return True


def why_not(session: Session, symbol: str) -> Refusal | None:
    """Why this symbol cannot be followed now, or None (S109-AC5)."""
    if symbol in _held(session)[1]:
        return "held"
    symbols = session.scalars(
        select(Company.price_symbol).join(Followed, Followed.company_id == Company.id)
    ).all()
    if symbol in symbols:
        return "followed"
    return "full" if len(symbols) >= MOST_FOLLOWED else None


def store_follow(
    session: Session,
    listing: CompanyListing,
    close: Close,
    *,
    source: str,
    now: datetime,
) -> uuid.UUID | None:
    """The company (one row per symbol), its close and the follow, together. None: the close cannot be stored, and
    the caller must roll back."""
    if close.currency is None or not _CURRENCY.fullmatch(close.currency):
        return None
    company = session.scalars(
        select(Company)
        .where(Company.price_symbol == listing.symbol)
        .order_by(Company.id)
    ).first()
    if company is None:
        company = Company(
            name=listing.name,
            ticker=listing.symbol,
            exchange=EXCHANGE_WORD[listing.market],
            instrument_type=listing.kind,
            currency=close.currency,
            price_symbol=listing.symbol,
        )
        session.add(company)
        session.flush()
    stored = store_prices(
        session,
        [PriceItem(company.id, company.currency, close)],
        source=source,
        fetched_at=now,
    )
    if stored.inserted + stored.existed != 1:
        return None
    row = Followed(company_id=company.id, followed_at=now)
    session.add(row)
    session.flush()
    return row.id
