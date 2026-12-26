"""S112-T2 test helpers: held made-up companies and five stored years, put in by S407's own store (D-009)."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from decimal import Decimal

from app.facts.filings.extraction.ifrs_statement import Statement, StatementLine
from tests.api.test_s404_holdings_route import Town

URL = "/api/marks"
TODAY = date(2026, 12, 7)  # the town clock's day
OUT = datetime(2026, 3, 20, 7, tzinfo=UTC)
# Exactly 10% after tax: 200 less 50 of 200, on 1,000 plus 500 less 0.
FIGURES = {
    "operating_profit": "200",
    "living_stock_gains": "0",
    "profit_before_tax": "200",
    "income_tax": "50",
    "total_equity": "1000",
    "borrowings": "500",
    "cash": "0",
    "total_assets": "2000",
}


def year(end: int, *without: str, bank: bool | None = False, **other: str) -> Statement:
    values = {k: v for k, v in {**FIGURES, **other}.items() if k not in without}
    lines = {k: StatementLine(Decimal(v), -6, "tag", "NOK") for k, v in values.items()}
    return Statement(date(end, 12, 31), "NOK", lines, bank)


def five(**newest: str) -> list[Statement]:
    return [year(2025, **newest), *(year(y) for y in (2024, 2023, 2022, 2021))]


def marks(t: Town) -> dict:  # type: ignore[type-arg]
    r = t.client.get(URL)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return r.json()


def tower(t: Town, company: uuid.UUID) -> dict:  # type: ignore[type-arg]
    return next(x for x in marks(t)["towers"] if x["id"] == str(company))
