"""S109 test helpers: follow a made-up company without the source (the follow route is S109-T2)."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from decimal import Decimal

from app.models.followed import Followed
from app.models.world_facts import Company, PricePoint
from tests.api.test_s404_holdings_route import Town

URL = "/api/market"
AT = datetime(2026, 12, 6, 12, 0, tzinfo=UTC)
TODAY = date(2026, 12, 7)  # the towns' clock starts here


def follow(
    t: Town,
    name: str = "Quokka Kites",
    symbol: str = "QUOKKA.OL",
    exchange: str = "OSLO",
    prices: dict[date, str] | None = None,
) -> str:
    """One company, its follow and its stored closes. Returns the follow's id."""
    with t.factory() as db:
        company = Company(
            name=name,
            ticker=symbol,
            exchange=exchange,
            instrument_type="stock",
            currency="NOK",
            price_symbol=symbol,
        )
        db.add(company)
        db.flush()
        for day, value in (prices or {}).items():
            db.add(
                PricePoint(
                    company_id=company.id,
                    as_of=day,
                    value=Decimal(value),
                    currency="NOK",
                    source="made-up closes",
                )
            )
        row = Followed(id=uuid.uuid4(), company_id=company.id, followed_at=AT)
        db.add(row)
        db.commit()
        return str(row.id)


def listed(t: Town) -> list[dict]:  # type: ignore[type-arg]
    r = t.client.get(URL)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return r.json()["followed"]


def stop(t: Town, follow_id: str, query: str = "?confirm=true"):  # type: ignore[no-untyped-def]
    return t.client.delete(f"{URL}/followed/{follow_id}{query}")
