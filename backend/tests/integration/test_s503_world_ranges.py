"""S503-T4: worth ranges, their reasons and the mood in the world answer. Made-up companies only (D-009).

Criteria: S503-AC4, AC6, AC8 and AC10 (API halves). Stored rows in, `GET /api/world` out, no outside call.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable, Iterator
from datetime import date, timedelta
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.engine.tables import worth_reasons_v1 as why
from app.main import create_app
from app.models.prices import FxRate
from app.models.world_facts import PricePoint, WorthRange
from app.world.sources import RealSource, get_world_source
from tests.auth_helpers import make_session, make_settings
from tests.integration.test_s407_walls_api import (
    COOKIE,
    NOW,
    factory,
    hold,
    no_outside_call,
)

__all__ = ["factory", "no_outside_call"]  # fixtures used by name

TODAY = NOW.date()
D = Decimal
Town = Callable[..., dict[str, Any]]


@pytest.fixture()
def tower(factory: sessionmaker[Session]) -> Iterator[Town]:
    """One company's tower, as the signed-in owner gets it on a day."""
    cfg = make_settings()
    app = create_app(cfg, lambda: NOW, db_factory=factory)
    day = [TODAY]

    def source() -> Iterator[RealSource]:
        with factory() as db:
            yield RealSource(db, today=lambda: day[0])

    app.dependency_overrides[get_world_source] = source
    with TestClient(app, base_url="https://testserver") as client:
        with factory() as db:
            client.cookies.set(COOKIE, make_session(db, cfg, now=NOW))

        def get(name: str = "PIP", on: date = TODAY) -> dict[str, Any]:
            day[0] = on
            answer = client.get("/api/world")
            assert answer.status_code == 200
            return next(t for t in answer.json()["towers"] if t["name"] == name)

        yield get


def price(
    db: Session, company: uuid.UUID, value: str, currency: str = "NOK", on: date = TODAY
) -> None:
    db.add(
        PricePoint(
            company_id=company,
            as_of=on,
            value=D(value),
            currency=currency,
            source="made up",
        )
    )


def worth(
    db: Session,
    company: uuid.UUID,
    *amounts: str,
    currency: str = "NOK",
    reason: str | None = None,
    on: date = TODAY,
) -> None:
    low, middle, high = [D(a) for a in amounts] or [None] * 3
    db.add(
        WorthRange(
            company_id=company,
            as_of=on,
            low=low,
            middle=middle,
            high=high,
            currency=currency if amounts else None,
            reason=reason,
            source="made up",
            rule_version="worth_v1",
        )
    )


def rate(db: Session, value: str, on: date, base: str = "USD") -> None:
    db.add(
        FxRate(
            as_of=on,
            base=base,
            quote="NOK",
            rate=D(value),
            source="made up",
            fetched_at=NOW,
        )
    )


def amounts(tower: dict[str, Any]) -> tuple[Any, ...]:
    r = tower["worth_range"]
    return r["low"], r["middle"], r["high"], r["currency"]


NOTHING = (None, None, None, None)


@pytest.mark.parametrize("reason", [why.FUND, why.NO_SHARES, why.too_few(2, 5)])
def test_s503_ac4_masked(
    factory: sessionmaker[Session], tower: Town, reason: str
) -> None:
    with factory.begin() as db:
        pip = hold(db, "PIP")
        price(db, pip, "10")
        worth(db, pip, reason=reason)
    got = tower()
    assert amounts(got) == NOTHING
    assert got["worth_range"]["reason"] == reason
    assert (got["mood"]["value"], got["mood"]["reason"]) == (
        "masked",
        "No worth guess yet",
    )


def test_s503_ac4_a_range_names_its_rule_and_day(
    factory: sessionmaker[Session], tower: Town
) -> None:
    with factory.begin() as db:
        pip = hold(db, "PIP")
        price(db, pip, "16", on=TODAY - timedelta(days=1))
        worth(db, pip, "15", "17", "19.2")
    got = tower()
    assert amounts(got) == ("15", "17", "19.2", "NOK")
    assert got["worth_range"]["source"] == "stored facts: worth range, worth_v1"
    assert got["worth_range"]["as_of"] == str(TODAY)
    assert (got["mood"]["value"], got["mood"]["as_of"]) == (
        "glum",
        str(TODAY - timedelta(days=1)),
    )
    assert got["mood"]["source"] == "stored facts: worth range and price"


@pytest.mark.parametrize(
    ("paid", "middle", "held"),
    [
        ("10", "30", False),
        ("10", "30.1", True),
        ("30", "10", False),
        ("30.1", "10", True),
    ],
)
def test_s503_ac6_held_back_masked(
    factory: sessionmaker[Session], tower: Town, paid: str, middle: str, held: bool
) -> None:
    with factory.begin() as db:
        pip = hold(db, "PIP")
        price(db, pip, paid)
        worth(db, pip, "1", middle, "99")
    got = tower()
    if held:
        assert amounts(got) == NOTHING
        assert got["worth_range"]["reason"] == why.TOO_FAR
        assert got["mood"]["reason"] == "No worth guess yet"
    else:
        assert amounts(got) == ("1", middle, "99", "NOK")
        assert got["mood"]["value"] in ("glum", "cheery")


def test_s503_ac6_an_old_price_still_judges_belief(
    factory: sessionmaker[Session], tower: Town
) -> None:
    with factory.begin() as db:
        pip = hold(db, "PIP")
        price(db, pip, "10", on=TODAY - timedelta(days=40))
        worth(db, pip, "1", "31", "99")
    got = tower()
    assert got["worth_range"]["reason"] == why.TOO_FAR
    assert (got["mood"]["value"], got["mood"]["reason"]) == (
        "masked",
        "No worth guess yet",
    )


def test_s503_ac8_reason_row_wins(factory: sessionmaker[Session], tower: Town) -> None:
    with factory.begin() as db:
        pip = hold(db, "PIP")
        price(db, pip, "16")
        worth(db, pip, "15", "17", "19.2", on=TODAY - timedelta(days=7))
    assert amounts(tower())[1] == "17"
    with factory.begin() as db:
        worth(db, pip, reason=why.NEWEST_A_LOSS)
    got = tower()
    assert amounts(got) == NOTHING
    assert got["worth_range"]["reason"] == why.NEWEST_A_LOSS
    assert got["mood"]["value"] == "masked"


def test_s503_ac10_usd_worth_nok_price(
    factory: sessionmaker[Session], tower: Town
) -> None:
    rate_day = TODAY - timedelta(days=5)
    with factory.begin() as db:
        demo = hold(db, "DEMO-1")
        price(db, demo, "95")
        worth(db, demo, "8", "10", "12", currency="USD")
        rate(db, "10", rate_day)
    got = tower("DEMO-1")
    assert got["mood"]["value"] == "glum"  # 95 against 80, 100 and 120
    assert got["mood"]["as_of"] == str(rate_day), "the oldest of the three"
    assert got["mood"]["source"] == "stored facts: worth range, price and exchange rate"
    assert amounts(got) == ("8", "10", "12", "USD")
    assert (got["price"]["amount"], got["price"]["currency"]) == ("95", "NOK")


@pytest.mark.parametrize(
    ("paid", "mood"),
    [("79.99", "gloomy"), ("80", "glum"), ("100", "cheery"), ("120.01", "giddy")],
)
def test_s503_ac10_the_edges_are_exact(
    factory: sessionmaker[Session], tower: Town, paid: str, mood: str
) -> None:
    with factory.begin() as db:
        demo = hold(db, "DEMO-1")
        price(db, demo, paid)
        worth(db, demo, "8", "10", "12", currency="USD")
        rate(db, "10", TODAY)
    assert tower("DEMO-1")["mood"]["value"] == mood


def test_s503_ac10_old_rate_masked(factory: sessionmaker[Session], tower: Town) -> None:
    with factory.begin() as db:
        demo = hold(db, "DEMO-1")
        price(db, demo, "95")
        worth(db, demo, "8", "10", "12", currency="USD")
        rate(db, "10", TODAY - timedelta(days=6))
    got = tower("DEMO-1")
    assert (got["mood"]["value"], got["mood"]["reason"]) == (
        "masked",
        "Price and worth are in different currencies",
    )
    assert amounts(got) == ("8", "10", "12", "USD"), (
        "not held back: it cannot be judged"
    )


@pytest.mark.parametrize("currency", ["NOK", "USD"])
def test_s503_ac10_a_price_dated_after_today_says_so(
    factory: sessionmaker[Session], tower: Town, currency: str
) -> None:
    with factory.begin() as db:
        demo = hold(db, "DEMO-1")
        price(db, demo, "95", on=TODAY + timedelta(days=1))
        worth(db, demo, "8", "10", "12", currency=currency)
        rate(db, "10", TODAY)
    got = tower("DEMO-1")
    assert (got["mood"]["value"], got["mood"]["reason"]) == (
        "asleep",
        "Price dated after today",
    )
    assert amounts(got) == ("8", "10", "12", currency), "no price to judge it by"
