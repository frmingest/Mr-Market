"""S405-T2: the insert-once store and the provider's latest_closes on a fake yfinance layer.
No network: the vendor object is replaced. Made-up tickers only (D-009)."""

from __future__ import annotations

from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path

import pandas as pd
import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.facts.market.close_batch import Close, Empty, Failed, Refused, judge_batch
from app.models import Base
from app.models.prices import FxRate, JobRun
from app.models.world_facts import Company, PricePoint
from app.providers.yfinance_provider import YFinanceMarketDataProvider
from app.records.prices_store import PriceItem, store_prices, store_rate

NOW = datetime(2027, 1, 12, 17, 30, tzinfo=UTC)  # Tuesday 18:30 Oslo
ROOT = Path(__file__).resolve().parents[3]


@pytest.fixture()
def s():
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


def company(s: Session, ticker: str, currency: str) -> Company:
    c = Company(
        name=f"Made Up {ticker}",
        ticker=ticker,
        exchange="XOSL",
        instrument_type="stock",
        currency=currency,
    )
    s.add(c)
    s.flush()
    return c


# ---- a fake yfinance layer ---------------------------------------------------
class FakeTicker:
    def __init__(self, bars, currency="NOK", end=None, error=None):
        self._bars, self._currency, self._end, self._error = bars, currency, end, error
        self.calls = 0

    def history(self, period="5d", interval="1d", auto_adjust=False):
        self.calls += 1
        if self._error:
            raise self._error
        if not self._bars:
            return pd.DataFrame()
        idx = pd.DatetimeIndex([pd.Timestamp(d) for d, _ in self._bars])
        return pd.DataFrame({"Close": [v for _, v in self._bars]}, index=idx)

    @property
    def history_metadata(self):
        end = self._end
        return (
            {
                "currency": self._currency,
                "currentTradingPeriod": {
                    "regular": {
                        "start": int(end.timestamp()) - 30000,
                        "end": int(end.timestamp()),
                    }
                },
            }
            if end
            else {"currency": self._currency}
        )


class RateLimitError(Exception):
    pass


def provider(monkeypatch, tickers: dict[str, FakeTicker]) -> YFinanceMarketDataProvider:
    p = YFinanceMarketDataProvider()
    seen: list[str] = []

    def fake(symbol: str):
        seen.append(symbol)
        return tickers[symbol]

    monkeypatch.setattr(p, "_ticker", fake)
    p.seen = seen  # type: ignore[attr-defined]
    return p


def test_s405_ac18_prices_and_rate_stored_once(s: Session, monkeypatch) -> None:
    pip, demo3 = company(s, "PIP", "NOK"), company(s, "DEMO-3", "USD")
    other = company(s, "DEMO-9", "NOK")  # not asked for: never priced
    p = provider(
        monkeypatch,
        {
            "PIP.OL": FakeTicker(
                [("2027-01-12", 12.5)], "NOK", datetime(2027, 1, 12, 16, tzinfo=UTC)
            ),
            "DEMO-3": FakeTicker(
                [("2027-01-11", 20.25)], "USD", datetime(2027, 1, 11, 21, tzinfo=UTC)
            ),
            # the FX day is still open at 17:30 UTC: Monday's rate is the last closed one
            "USDNOK=X": FakeTicker(
                [("2027-01-11", 10.8), ("2027-01-12", 10.9)],
                "NOK",
                datetime(2027, 1, 12, 23, tzinfo=UTC),
            ),
        },
    )
    got = p.latest_closes(["PIP.OL", "DEMO-3", "USDNOK=X"], NOW)
    assert p.seen == ["PIP.OL", "DEMO-3", "USDNOK=X"]
    assert got["PIP.OL"] == Close(Decimal("12.5"), "NOK", date(2027, 1, 12))
    assert not judge_batch(got).run_failed

    items = [
        PriceItem(pip.id, "NOK", got["PIP.OL"]),
        PriceItem(demo3.id, "USD", got["DEMO-3"]),
    ]
    r1 = store_prices(s, items, source="yfinance", fetched_at=NOW)
    rate = got["USDNOK=X"]
    assert isinstance(rate, Close)
    assert store_rate(s, rate.trading_date, "USD", "NOK", rate.value, "yfinance", NOW)
    assert (r1.inserted, r1.existed) == (2, 0)
    r2 = store_prices(s, items, source="yfinance", fetched_at=NOW)
    assert not store_rate(
        s, rate.trading_date, "USD", "NOK", rate.value, "yfinance", NOW
    )
    assert (r2.inserted, r2.existed) == (0, 2)
    s.flush()
    rows = s.scalars(select(PricePoint)).all()
    assert len(rows) == 2 and all(r.company_id != other.id for r in rows)
    pr = next(r for r in rows if r.company_id == pip.id)
    assert (pr.value, pr.currency, pr.source) == (Decimal("12.5"), "NOK", "yfinance")
    assert pr.fetched_at is not None and pr.fetched_at.replace(tzinfo=UTC) == NOW
    fx = s.scalars(select(FxRate)).one()
    assert (fx.as_of, fx.base, fx.quote, fx.rate) == (
        date(2027, 1, 11),
        "USD",
        "NOK",
        Decimal("10.8"),
    )
    assert s.scalar(select(func.count()).select_from(JobRun)) == 0


def test_s405_ac18_nok_only_needs_no_rate(s: Session, monkeypatch) -> None:
    pip = company(s, "PIP", "NOK")
    p = provider(
        monkeypatch,
        {
            "PIP.OL": FakeTicker(
                [("2027-01-12", 12.5)], "NOK", datetime(2027, 1, 12, 16, tzinfo=UTC)
            ),
        },
    )
    got = p.latest_closes(["PIP.OL"], NOW)
    store_prices(
        s, [PriceItem(pip.id, "NOK", got["PIP.OL"])], source="yfinance", fetched_at=NOW
    )  # type: ignore[arg-type]
    assert p.seen == ["PIP.OL"]  # no FX symbol asked
    assert s.scalar(select(func.count()).select_from(FxRate)) == 0


def test_s405_ac3_holiday_keeps_trading_date(s: Session, monkeypatch) -> None:
    pip = company(s, "PIP", "NOK")
    # Oslo closed on the run day: the source gives the previous close with its own date.
    p = provider(
        monkeypatch,
        {
            "PIP.OL": FakeTicker(
                [("2027-01-08", 11.0)], "NOK", datetime(2027, 1, 8, 16, tzinfo=UTC)
            ),
        },
    )
    got = p.latest_closes(["PIP.OL"], NOW)["PIP.OL"]
    assert isinstance(got, Close) and got.trading_date == date(2027, 1, 8)
    item = PriceItem(pip.id, "NOK", got)
    store_prices(s, [item], source="yfinance", fetched_at=NOW)
    again = store_prices(s, [item], source="yfinance", fetched_at=NOW)
    assert again.inserted == 0
    assert s.scalars(select(PricePoint.as_of)).all() == [date(2027, 1, 8)]


def test_s405_ac12_trading_date_not_run_date(s: Session, monkeypatch) -> None:
    pip, demo3 = company(s, "PIP", "NOK"), company(s, "DEMO-3", "USD")
    p = provider(
        monkeypatch,
        {
            "PIP.OL": FakeTicker(
                [("2027-01-11", 12.0), ("2027-01-12", 12.5)],
                "NOK",
                datetime(2027, 1, 12, 16, tzinfo=UTC),
            ),
            # US session of Tuesday is still open at 17:30 UTC: its bar is dropped, Monday's close is the price.
            "DEMO-3": FakeTicker(
                [("2027-01-11", 20.0), ("2027-01-12", 20.5)],
                "USD",
                datetime(2027, 1, 12, 21, tzinfo=UTC),
            ),
        },
    )
    got = p.latest_closes(["PIP.OL", "DEMO-3"], NOW)
    items = [
        PriceItem(pip.id, "NOK", got["PIP.OL"]),
        PriceItem(demo3.id, "USD", got["DEMO-3"]),
    ]  # type: ignore[arg-type]
    store_prices(s, items, source="yfinance", fetched_at=NOW)
    by = {r.company_id: (r.as_of, r.value) for r in s.scalars(select(PricePoint))}
    assert by[pip.id] == (date(2027, 1, 12), Decimal("12.5"))
    assert by[demo3.id] == (date(2027, 1, 11), Decimal(20))


def test_s405_ac6_currency_mismatch_stores_nothing(s: Session, monkeypatch) -> None:
    demo1, pence = company(s, "DEMO-1", "NOK"), company(s, "DEMO-4", "GBP")
    p = provider(
        monkeypatch,
        {
            "DEMO-1": FakeTicker(
                [("2027-01-12", 5.0)], "EUR", datetime(2027, 1, 12, 16, tzinfo=UTC)
            ),
            "DEMO-4": FakeTicker(
                [("2027-01-12", 500.0)], "GBp", datetime(2027, 1, 12, 16, tzinfo=UTC)
            ),
        },
    )
    got = p.latest_closes(["DEMO-1", "DEMO-4"], NOW)
    items = [
        PriceItem(demo1.id, "NOK", got["DEMO-1"]),
        PriceItem(pence.id, "GBP", got["DEMO-4"]),
    ]  # type: ignore[arg-type]
    r = store_prices(s, items, source="yfinance", fetched_at=NOW)
    assert (r.inserted, r.currency_mismatch) == (0, 2)
    assert s.scalar(select(func.count()).select_from(PricePoint)) == 0


def test_s405_ac6_missing_currency_is_a_mismatch(s: Session) -> None:
    c = company(s, "DEMO-1", "NOK")
    r = store_prices(
        s,
        [PriceItem(c.id, "NOK", Close(Decimal(5), None, date(2027, 1, 12)))],
        source="yfinance",
        fetched_at=NOW,
    )
    assert (r.inserted, r.currency_mismatch) == (0, 1)


def test_s405_ac5_unknown_vs_outage_told_apart(monkeypatch) -> None:
    ok = FakeTicker(
        [("2027-01-12", 12.5)], "NOK", datetime(2027, 1, 12, 16, tzinfo=UTC)
    )
    p = provider(monkeypatch, {"PIP.OL": ok, "DEMO-2": FakeTicker([])})
    got = p.latest_closes(["PIP.OL", "DEMO-2"], NOW)
    assert isinstance(got["DEMO-2"], Empty)
    v = judge_batch(got)
    assert not v.outage and not v.run_failed and v.unknown == ["DEMO-2"]

    p = provider(
        monkeypatch,
        {
            "PIP.OL": FakeTicker(
                [], error=RateLimitError("Too Many Requests secret-PIP")
            ),
            "DEMO-2": FakeTicker([]),
        },
    )
    got = p.latest_closes(["PIP.OL", "DEMO-2"], NOW)
    f = got["PIP.OL"]
    assert isinstance(f, Failed) and f.rate_limited and f.error_type == "RateLimitError"
    assert "PIP" not in repr(f)  # the type name only, never the message
    assert judge_batch(got).outage

    p = provider(
        monkeypatch,
        {
            "PIP.OL": ok,
            "DEMO-2": FakeTicker([], error=ValueError("boom")),
        },
    )
    v = judge_batch(p.latest_closes(["PIP.OL", "DEMO-2"], NOW))
    assert v.failed == ["DEMO-2"] and not v.outage and v.run_failed


def test_s405_ac15_refused_number_is_unknown_never_zero(monkeypatch) -> None:
    now_end = datetime(2027, 1, 12, 16, tzinfo=UTC)
    p = provider(
        monkeypatch,
        {
            "A": FakeTicker([("2027-01-12", float("nan"))], "NOK", now_end),
            "B": FakeTicker([("2027-01-12", 0.0)], "NOK", now_end),
            "C": FakeTicker([("2027-01-12", 3.1)], "NOK", now_end),
        },
    )
    got = p.latest_closes(["A", "B", "C"], NOW)
    assert isinstance(got["A"], Refused) and isinstance(got["B"], Refused)
    v = judge_batch(got)
    assert v.refused == ["A", "B"] and v.unknown == [] and v.priced == ["C"]
    assert got["C"] == Close(Decimal("3.1"), "NOK", date(2027, 1, 12))


def test_s405_ac18_no_symbols_makes_no_call(monkeypatch) -> None:
    p = provider(monkeypatch, {})
    assert p.latest_closes([], NOW) == {}
    assert p.seen == []  # type: ignore[attr-defined]


def test_s405_ac10_price_source_registered() -> None:
    reg = (ROOT / "docs/compliance/third-party-register.md").read_text()
    row = next(x for x in reg.splitlines() if "yfinance" in x and x.startswith("|"))
    low = row.lower()
    assert "decision pending" not in reg.lower()
    for word in (
        "yahoo",
        "owner-only",
        "unlicensed",
        "replace before sharing",
        "d-045",
        "server ip",
        "ticker",
    ):
        assert word in low, word
    dm = (ROOT / "docs/compliance/data-map.md").read_text().lower()
    flow = next(x for x in dm.splitlines() if x.startswith("| price request"))
    assert "yahoo" in flow and "fx pair" in flow and "d-045" in flow
    assert "chosen price source" not in dm


def test_s405_ac3_price_key_is_unique_so_insert_once_cannot_race(s: Session) -> None:
    from sqlalchemy.exc import IntegrityError

    c = company(s, "DEMO-9", "NOK")
    row = {
        "company_id": c.id,
        "as_of": date(2027, 1, 12),
        "value": Decimal(5),
        "currency": "NOK",
        "source": "x",
    }
    s.add(PricePoint(**row))
    s.flush()
    s.add(PricePoint(**row))
    with pytest.raises(IntegrityError):
        s.flush()
