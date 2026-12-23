"""S405-T3: a read and an upload call nobody. Criterion: S405-AC17, at the API (job half: test_s405_prices_job.py).

Sockets are refused. yfinance need not go through Python sockets, so the provider's call is replaced too:
every call to it is recorded. Made-up names and numbers only (D-009).
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

import pytest

from app.jobs import prices_daily
from app.providers import yfinance_search
from app.providers.yfinance_provider import YFinanceMarketDataProvider
from app.records.imports.positions import HeldRow, store_holdings
from tests.api.test_s404_holdings_route import FILE_A, START, _town
from tests.integration.price_job_helpers import (
    FIRST,
    REAL,
    good,
    no_outside_call,
)

__all__ = ["no_outside_call"]  # autouse fixture: sockets refused


def test_s405_ac17_upload_and_world_routes_call_nobody(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    source = good()

    def latest_closes(_: object, symbols: list[str], now: datetime) -> dict:
        return source.latest_closes(symbols, now)

    monkeypatch.setattr(YFinanceMarketDataProvider, "latest_closes", latest_closes)
    searched: list[str] = []
    monkeypatch.setattr(
        yfinance_search, "search_listings", lambda isin: searched.append(isin) or []
    )
    town = _town()
    with town.client:
        # The broker file has no ticker, so it gives no price symbol: hold one company that already has one,
        # or the job would have nothing to ask for.
        held = HeldRow(
            "PIP",
            "Pip's Lemonade ASA",
            Decimal(1),
            "NOK",
            isin="NO0000000011",
            exchange="XOSL",
        )
        with town.factory() as db:  # dated before the upload, so the upload replaces it
            store_holdings(db, [held], None, "0" * 64, START)
            db.commit()

        upload = town.upload(FILE_A)
        assert (upload.status_code, upload.json()["outcome"]) == (200, "stored")
        world = town.client.get("/api/world")
        assert world.status_code == 200
        assert len(world.json()["towers"]) == 3
        assert source.calls == [] and searched == []

        assert prices_daily.run(town.factory, FIRST, REAL) == 0  # the real source
        assert source.calls == [["PIP.OL"]]
