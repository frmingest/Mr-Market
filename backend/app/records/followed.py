"""Read and stop follows (S109-T1, plan decisions 1 and 3). The caller owns the transaction; nothing here logs.

Whether a followed company is held is judged at read time, by equal price symbol: an upload matches companies by
ISIN or ticker, so it may have made a second row for the same company (S109-AC10).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.followed import Followed
from app.models.world_facts import Company, PricePoint
from app.world.gather import held_quantities


@dataclass(frozen=True)
class FollowedRow:
    follow: Followed
    company: Company
    price: PricePoint | None  # the newest stored close; None: none stored
    held: bool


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
    held_ids = list(held_quantities(session))
    held_symbols = set(
        session.scalars(select(Company.price_symbol).where(Company.id.in_(held_ids)))
    ) - {None}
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
