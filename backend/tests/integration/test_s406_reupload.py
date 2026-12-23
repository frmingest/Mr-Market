"""S406-T3: a re-upload keeps a found price symbol (S406-AC10, store and route half; plan decision 10).

The lookup job is S406-T4: a found symbol is written straight onto the company here. Made-up data only (D-009):
PIP, Pip's Lemonade, ISIN NO000PIP0012.
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.models import Base
from app.models.world_facts import Company
from app.records.imports.positions import HeldRow, store_holdings
from tests.api.test_s404_holdings_route import _town
from tests.unit.test_s404_parser import blob, line

ISIN = "NO000PIP0012"
T1 = datetime(2026, 12, 7, 9, 0, tzinfo=UTC)


@pytest.fixture()
def db() -> Iterator[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session


def upload(
    db: Session, n: int, exchange: str | None, ticker: str | None = None
) -> Company:
    """The n-th upload of one holding, as the broker layout gives it: no ticker unless said."""
    row = HeldRow(
        ticker=ticker,
        name="Pip's Lemonade",
        quantity=Decimal(10 + n),
        currency="NOK",
        isin=ISIN,
        exchange=exchange,
    )
    store_holdings(db, [row], None, f"h{n}", T1 + timedelta(days=n))
    return db.scalars(select(Company)).one()


def found(db: Session, exchange: str, symbol: str) -> None:
    upload(db, 1, exchange).price_symbol = symbol
    db.flush()


@pytest.mark.parametrize(
    ("before", "after", "symbol"),
    [
        ("Oslo Børs", "Oslo Børs", "PIP.OL"),
        ("Oslo Børs", "XOSL", "PIP.OL"),  # other words, same market
        ("NYSE", "NASDAQ", "PIP"),
    ],
)
def test_s406_ac10_same_market_keeps_symbol(
    db: Session, before: str, after: str, symbol: str
) -> None:
    found(db, before, symbol)
    company = upload(db, 2, after)
    assert (company.price_symbol, company.exchange) == (symbol, after)


@pytest.mark.parametrize(
    ("before", "after", "symbol"),
    [
        ("Oslo Børs", "NYSE", "PIP.OL"),
        ("NYSE", "Oslo Børs", "PIP"),
        ("Oslo Børs", "Made Up Market", "PIP.OL"),  # now unknown
    ],
)
def test_s406_ac10_market_change_clears_symbol(
    db: Session, before: str, after: str, symbol: str
) -> None:
    found(db, before, symbol)
    company = upload(db, 2, after)
    assert (company.price_symbol, company.exchange) == (None, after)


def test_s406_ac10_no_market_in_the_upload_changes_nothing(db: Session) -> None:
    found(db, "Oslo Børs", "PIP.OL")
    company = upload(db, 2, None)
    assert (company.price_symbol, company.exchange) == ("PIP.OL", "Oslo Børs")


def test_s406_ac10_ticker_rule_unchanged(db: Session) -> None:
    """A real ticker in the file still sets the symbol, whatever was found before."""
    found(db, "Oslo Børs", "PIPL.OL")
    assert upload(db, 2, "Oslo Børs", "PIP").price_symbol == "PIP.OL"
    assert upload(db, 3, "NYSE", "PIP").price_symbol == "PIP"
    # a later file without the ticker keeps that symbol on the same market
    assert upload(db, 4, "NYSE").price_symbol == "PIP"


def test_s406_ac10_isin_label_gives_null_symbol(db: Session) -> None:
    """With no ticker the ISIN only labels the company; the ticker rule never runs on it."""
    for n in (1, 2):
        company = upload(db, n, "Oslo Børs")
        assert (company.ticker, company.price_symbol) == (ISIN, None)


def test_s406_ac10_upload_route_keeps_found_symbol() -> None:
    town = _town()

    def file(qty: str, market: str = "Oslo Børs") -> bytes:
        return blob([line(qty=qty, isin=ISIN, market=market)])

    def symbol() -> str | None:
        with town.factory() as session:
            return session.scalars(select(Company.price_symbol)).one()

    with town.client:
        assert town.upload(file("40")).status_code == 200
        with town.factory() as session:
            session.scalars(select(Company)).one().price_symbol = "PIP.OL"
            session.commit()
        assert town.upload(file("41")).json()["outcome"] == "stored"
        assert symbol() == "PIP.OL"
        assert town.upload(file("41", "NYSE")).json()["outcome"] == "stored"
        assert symbol() is None
