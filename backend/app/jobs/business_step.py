"""The weekend job's last step: each held company's business from Yahoo (S323-T2, plan "The lookup").

Its own list: held, with a price symbol (Oslo or not), not a fund, no pick, and none stored in the last 365 days.
No session is open while Yahoo is asked. Each business found is its own commit. After "too many requests" it asks no
more. It never raises, and never changes the run's outcome. Only the business columns are written, never
`companies.sector`. It logs nothing: the job logs the counts and error type names.
"""

from __future__ import annotations

import uuid
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.business import business_of, due_for_lookup
from app.engine.instrument_types import INSTRUMENT_TYPES, STOCK
from app.engine.tables import businesses_v1 as t
from app.facts.market.close_batch import Failed
from app.models.businesses import Business
from app.models.world_facts import Company
from app.providers.yfinance_business import Lookup, look_up_business
from app.world.gather import held_quantities


@dataclass
class BusinessTally:
    """Numbers only."""

    asked: int = 0
    stored: int = 0
    failed: int = 0
    errors: Counter[str] = field(default_factory=Counter)

    def counts(self) -> dict[str, int]:
        return {
            "business_asked": self.asked,
            "business_stored": self.stored,
            "business_failed": self.failed,
        }


def yahoo_business() -> Lookup:
    return look_up_business


def _to_ask(session: Session, today: date) -> list[tuple[uuid.UUID, str]]:
    rows = session.execute(
        select(
            Company.id,
            Company.price_symbol,
            Company.instrument_type,
            Business.picked,
            Business.looked_up_on,
        )
        .outerjoin(Business, Business.company_id == Company.id)
        .where(Company.id.in_(list(held_quantities(session))))
        .order_by(Company.id)
    )
    return [
        (company_id, symbol)
        for company_id, symbol, kind, picked, looked_up_on in rows
        if symbol
        and not (kind in INSTRUMENT_TYPES and kind != STOCK)
        and picked is None
        and due_for_lookup(looked_up_on, today)
    ]


def _store(session: Session, company_id: uuid.UUID, name: str, today: date) -> None:
    """The lookup's three columns only: a pick made while Yahoo was asked stays."""
    row = session.scalars(
        select(Business).where(Business.company_id == company_id)
    ).first()
    if row is None:
        row = Business(company_id=company_id)
        session.add(row)
    row.looked_up, row.source, row.looked_up_on = name, t.SOURCE, today
    session.commit()


def look_up_businesses(
    factory: Callable[[], Session], make_lookup: Callable[[], Lookup], today: date
) -> BusinessTally:
    tally = BusinessTally()
    try:
        with factory() as session:
            wanted = _to_ask(session, today)
        lookup = make_lookup() if wanted else None
        for company_id, symbol in wanted:
            assert lookup is not None
            tally.asked += 1
            answer = lookup(symbol)
            if isinstance(answer, Failed):
                tally.failed += 1
                tally.errors[answer.error_type] += 1
                if answer.rate_limited:
                    break
                continue
            name = business_of(answer)
            if name is None:
                continue
            try:
                with factory() as session:
                    _store(session, company_id, name, today)
                tally.stored += 1
            except Exception as error:  # noqa: BLE001  (one save's failure stops nothing else)
                tally.errors[type(error).__name__] += 1
    except Exception as error:  # noqa: BLE001  (the run's other work stays as it was)
        tally.errors[type(error).__name__] += 1
    return tally
