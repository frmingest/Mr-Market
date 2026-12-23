"""S405-T3 test helpers: a fake price source, made-up holdings and readers. No network."""

from __future__ import annotations

import logging
import socket
from collections.abc import Callable
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import NamedTuple

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.facts.market.close_batch import Close, Empty, Failed
from app.jobs import prices_daily
from app.models import Base
from app.models.prices import JobRun
from app.models.world_facts import Company, PricePoint, WorthRange
from app.records.imports.positions import HeldRow, store_holdings
from app.world.build import build_world
from app.world.sources import RealSource


class Mode(NamedTuple):
    sample_mode: bool


REAL = Mode(False)
SAMPLE = Mode(True)


def utc(day: int, hour: int = 17, minute: int = 30, month: int = 1) -> datetime:
    return datetime(2027, month, day, hour, minute, tzinfo=UTC)


FIRST = utc(12)  # Tuesday 2027-01-12, 18:30 Oslo
RETRY = utc(12, 18)  # 19:30 Oslo
THIRD = utc(12, 19)  # 20:30 Oslo


def close(value: str, currency: str | None, day: int = 12) -> Close:
    return Close(Decimal(value), currency, date(2027, 1, day))


class Source:
    """A fake price source: fixed answers, every call recorded."""

    name = "fake-source"

    def __init__(self, answers: dict[str, object] | None = None, error=None) -> None:
        self.answers = answers or {}
        self.error = error
        self.calls: list[list[str]] = []

    def latest_closes(self, symbols: list[str], now: datetime) -> dict:
        self.calls.append(list(symbols))
        # what yfinance does on its own logger, with the symbol in the text
        logging.getLogger("yfinance").error("%s: possibly delisted", symbols[0])
        if self.error is not None:
            raise self.error
        return {s: self.answers.get(s, Empty()) for s in symbols}


def good() -> Source:
    return Source(
        {
            "PIP.OL": close("12.5", "NOK"),
            "DEMO-3": close("20.25", "USD", 11),
            "USDNOK=X": close("10.9", "NOK", 11),
        }
    )


def down() -> Source:
    failed = Failed("ConnectionError")
    return Source({s: failed for s in ("PIP.OL", "DEMO-3", "USDNOK=X")})


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


@pytest.fixture(autouse=True)
def no_outside_call(monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(*_a: object, **_k: object) -> None:
        raise AssertionError("an outside call was made")

    monkeypatch.setattr(socket.socket, "connect", refuse)
    monkeypatch.setattr(socket, "create_connection", refuse)


PIP = HeldRow("PIP", "Pip's Lemonade", Decimal(7319), "NOK", exchange="XOSL")
DEMO2 = HeldRow("DEMO-2", "Made Up Two", Decimal(2), "NOK", exchange="XOSL")
DEMO3 = HeldRow("DEMO-3", "Made Up Three", Decimal(3), "USD", exchange="XNYS")
NOMARKET = HeldRow("DEMO-4", "Made Up Four", Decimal(4), "NOK")  # no symbol


def hold(factory: sessionmaker[Session], *rows: HeldRow) -> None:
    with factory() as s:
        store_holdings(s, list(rows), None, "0" * 64, utc(1))
        s.commit()


def no_search(isin: str):
    """The S405 rows give nothing to look up; a search here would be a mistake."""
    raise AssertionError("a search was made")


def run(
    factory: Callable[[], Session] | None,
    source: Source,
    now: datetime = FIRST,
    cfg: Mode = REAL,
) -> int:
    return prices_daily.run(factory, now, cfg, lambda: source, lambda: no_search)


def count(factory: sessionmaker[Session], model: type) -> int:
    with factory() as s:
        return s.scalar(select(func.count()).select_from(model)) or 0


def prices(factory: sessionmaker[Session]) -> dict[str, tuple[date, Decimal]]:
    with factory() as s:
        rows = s.execute(
            select(Company.ticker, PricePoint.as_of, PricePoint.value).join(
                PricePoint, PricePoint.company_id == Company.id
            )
        )
        return {t: (d, v) for t, d, v in rows}


def runs(factory: sessionmaker[Session]) -> list[tuple[str, str, dict]]:
    with factory() as s:
        rows = s.scalars(select(JobRun).order_by(JobRun.slot))
        return [(r.slot, r.outcome, r.counts) for r in rows]


def tower(factory: sessionmaker[Session], name: str, day: date):
    """The tower as the world shows it that day, with a made-up worth range so mood can show."""
    with factory() as s:
        c = s.scalars(select(Company).where(Company.name == name)).one()
        if s.scalar(select(WorthRange.id).where(WorthRange.company_id == c.id)) is None:
            s.add(
                WorthRange(
                    company_id=c.id,
                    as_of=date(2027, 1, 1),
                    low=Decimal(5),
                    middle=Decimal(10),
                    high=Decimal(20),
                    currency=c.currency,
                    source="made-up ranges",
                    rule_version="made-up",
                )
            )
            s.commit()
        world = build_world(RealSource(s, today=lambda: day).inputs())
    return next(t for t in world.towers if t.name == name)
