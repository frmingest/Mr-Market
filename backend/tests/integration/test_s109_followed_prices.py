"""S109-T3: followed companies in the weekday price job. Criterion: S109-AC9. Made-up companies, a fake source."""

from __future__ import annotations

import logging
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.models.followed import Followed
from app.models.prices import FxRate
from app.models.world_facts import Company, PricePoint
from tests.integration.price_job_helpers import (
    DEMO3,
    FIRST,
    PIP,
    Source,
    close,
    count,
    factory,
    good,
    hold,
    no_outside_call,
    prices,
    run,
    runs,
)

__all__ = ["factory", "no_outside_call"]


def follow(
    factory: sessionmaker[Session], symbol: str | None, currency: str = "NOK"
) -> None:
    """A company known only from the marketplace; its ticker says so."""
    with factory() as s:
        company = Company(
            name="Quokka Kites",
            ticker=f"followed {symbol}",
            currency=currency,
            price_symbol=symbol,
        )
        s.add(company)
        s.flush()
        s.add(Followed(company_id=company.id, followed_at=FIRST))
        s.commit()


def test_s109_ac9_weekday_run(factory: sessionmaker[Session]) -> None:
    """PIP followed; DEMO-3 both followed (its own row) and held."""
    hold(factory, DEMO3)
    follow(factory, "PIP.OL")
    follow(factory, "DEMO-3", "USD")
    source = good()
    assert run(factory, source) == 0
    assert [sorted(c) for c in source.calls] == [["DEMO-3", "PIP.OL", "USDNOK=X"]]
    assert prices(factory) == {
        "DEMO-3": (date(2027, 1, 11), Decimal("20.25")),
        "followed PIP.OL": (date(2027, 1, 12), Decimal("12.5")),
    }
    [(_, outcome, counts)] = runs(factory)
    assert outcome == "ok"
    assert (counts["companies"], counts["followed"], counts["stored"]) == (1, 1, 2)


def test_s109_ac9_a_followed_company_asks_for_no_rate(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP)
    follow(factory, "DEMO-3", "USD")
    source = good()
    assert run(factory, source) == 0
    assert source.calls == [["DEMO-3", "PIP.OL"]]
    assert count(factory, FxRate) == 0


def test_s109_ac9_followed_with_nothing_held(factory: sessionmaker[Session]) -> None:
    follow(factory, "PIP.OL")
    source = good()
    assert run(factory, source) == 0
    assert source.calls == [["PIP.OL"]]
    assert count(factory, PricePoint) == 1


def test_s109_ac9_the_held_row_followed_is_asked_once(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP)
    with factory() as s:
        company = s.scalars(select(Company)).one()
        s.add(Followed(company_id=company.id, followed_at=FIRST))
        s.commit()
    source = good()
    assert run(factory, source) == 0
    assert source.calls == [["PIP.OL"]]
    [(_, _, counts)] = runs(factory)
    assert (counts["companies"], counts["followed"]) == (1, 0)


def test_s109_ac9_by_s405s_rules(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    """Another currency is a mismatch, a missing symbol is never sent, and no log line names anything."""
    follow(factory, None)
    follow(factory, "PIP.OL", "NOK")
    source = Source({"PIP.OL": close("12.5", "SEK")})
    with caplog.at_level(logging.INFO):
        assert run(factory, source) == 0
    assert source.calls == [["PIP.OL"]]
    assert count(factory, PricePoint) == 0
    [(_, _, counts)] = runs(factory)
    assert counts["currency_mismatch"] == 1
    for secret in ("Quokka", "PIP", "12.5"):
        assert secret not in caplog.text
