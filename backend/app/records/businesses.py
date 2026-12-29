"""Read and pick the held companies' businesses (S323-T3). Asks nobody; never writes `companies`.

The caller owns the transaction: `pick` flushes, never commits. Nothing here logs.
"""

from __future__ import annotations

import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.business import shown
from app.models.businesses import Business
from app.models.world_facts import Company
from app.schemas.businesses_v1 import BusinessV1
from app.world.gather import held_quantities


def _item(company_id: uuid.UUID, row: Business | None, today: date) -> BusinessV1:
    view = shown(
        row.picked if row else None,
        row.picked_on if row else None,
        row.looked_up if row else None,
        row.looked_up_on if row else None,
        today,
    )
    return BusinessV1.model_validate(
        {
            "id": str(company_id),
            "looked_up": row.looked_up if row else None,
            **vars(view),
        }
    )


def read_businesses(session: Session, today: date) -> list[BusinessV1]:
    """Every held company in name order, in two queries after the held one."""
    ids = list(held_quantities(session))
    companies = session.scalars(select(Company).where(Company.id.in_(ids)))
    rows = {
        row.company_id: row
        for row in session.scalars(select(Business).where(Business.company_id.in_(ids)))
    }
    ordered = sorted(companies, key=lambda c: (c.name.casefold(), str(c.id)))
    return [_item(c.id, rows.get(c.id), today) for c in ordered]


def pick(
    session: Session, company_id: uuid.UUID, name: str | None, today: date
) -> BusinessV1 | None:
    """Store his pick, or with None take it back. None back: the company is not held now."""
    if company_id not in held_quantities(session):
        return None
    row = session.scalars(
        select(Business).where(Business.company_id == company_id)
    ).first()
    if row is None and name is not None:
        row = Business(company_id=company_id)
        session.add(row)
    if row is not None:
        row.picked, row.picked_on = name, None if name is None else today
    session.flush()
    return _item(company_id, row, today)
