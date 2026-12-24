"""S110 test helpers: held made-up companies and their stored yearly reports, put in by S407's own store."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from decimal import Decimal

from app.facts.filings.extraction.ifrs_statement import Statement, StatementLine
from app.facts.filings.store import Announcement, store_refusal, store_report
from app.models.world_facts import Account, Company, Position, PositionSnapshot
from tests.api.test_s404_holdings_route import Town

URL = "/api/library"
Y25, Y24, Y23 = date(2025, 12, 31), date(2024, 12, 31), date(2023, 12, 31)
FETCHED = datetime(2026, 11, 1, 6, tzinfo=UTC)
NEWSWEB = "https://newsweb.oslobors.no/message/"
FIGURES = {
    "operating_profit": "70000000",
    "interest_paid": "9000000",
    "profit_to_ordinary": "-45600000",
    "ordinary_equity": "400000000",
    "total_assets": "1000000000.5",
    "cash": "50000000",
    "borrowings": "0",
    "capital_spending": "12000000",
    "shares": "12345678",
    "lease_payments": "1",  # stored, never shown
}


def hold(t: Town, *names: str, **said: str | None) -> dict[str, uuid.UUID]:
    """One account holding these companies now. `said` overrides what is stored of each company."""
    with t.factory() as db:
        account = Account(name="Made-up account")
        db.add(account)
        db.flush()
        snap = PositionSnapshot(
            account_id=account.id, taken_at=FETCHED, file_hash=uuid.uuid4().hex
        )
        db.add(snap)
        db.flush()
        ids = {}
        for name in names:
            stored = {"exchange": "OSLO", "instrument_type": "stock", **said}
            c = Company(name=name, ticker=name[:20], currency="NOK", **stored)
            db.add(c)
            db.flush()
            db.add(Position(snapshot_id=snap.id, company_id=c.id, quantity=Decimal(3)))
            ids[name] = c.id
        db.commit()
        return ids


def year(end: date, *without: str, **other: str) -> Statement:
    values = {k: v for k, v in {**FIGURES, **other}.items() if k not in without}
    lines = {
        k: StatementLine(Decimal(v), -6, "tag", None if k == "shares" else "NOK")
        for k, v in values.items()
    }
    return Statement(end, "NOK", lines, False)


def report(
    t: Town,
    company: uuid.UUID,
    message: str,
    out: datetime,
    *years: Statement,
    url: str | None = None,
) -> None:
    """A read report with these years, or a refused one with none."""
    announced = Announcement(message, NEWSWEB + message if url is None else url, out)
    with t.factory() as db:
        if years:
            assert store_report(
                db,
                company,
                announced,
                sha256="ab" * 32,
                statements=years,
                fetched_at=FETCHED,
            )
        else:
            store_refusal(db, company, announced, fetched_at=FETCHED)
        db.commit()


def shelves(t: Town) -> dict[str, dict]:  # type: ignore[type-arg]
    r = t.client.get(URL)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return {c["name"]: c for c in r.json()["companies"]}


def book(t: Town, company: uuid.UUID) -> dict:  # type: ignore[type-arg]
    r = t.client.get(f"{URL}/{company}")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return r.json()
