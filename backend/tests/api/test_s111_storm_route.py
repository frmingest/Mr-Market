"""S111-T1: `GET /api/storm`. Criteria: S111-AC5 and the API half of S111-AC7.

TestClient, in-memory SQLite, sockets refused. The judged day is fixed through the world source seam. Companies and
prices are made up.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Iterator
from datetime import date, timedelta
from decimal import Decimal

import pytest

from app.models.world_facts import PricePoint
from app.world.sources import RealSource, get_world_source
from tests.api.library_town import hold
from tests.api.test_s404_holdings_route import Town, _town
from tests.integration.price_job_helpers import no_outside_call
from tests.statement_watch import StatementWatcher

__all__ = ["no_outside_call"]  # autouse fixture: sockets refused

URL = "/api/storm"
TODAY = date(2026, 12, 7)


def fix_day(t: Town) -> None:
    def source() -> Iterator[RealSource]:
        with t.factory() as db:
            yield RealSource(db, lambda: TODAY)

    t.client.app.dependency_overrides[get_world_source] = source  # type: ignore[attr-defined]


@pytest.fixture()
def town() -> Iterator[Town]:
    t = _town()
    fix_day(t)
    with t.client:
        yield t


def price(t: Town, company: uuid.UUID, value: str, day: date = TODAY) -> None:
    with t.factory() as db:
        db.add(
            PricePoint(
                company_id=company,
                as_of=day,
                value=Decimal(value),
                currency="COIN",
                source="made-up closes",
            )
        )
        db.commit()


def got(t: Town) -> dict:  # type: ignore[type-arg]
    r = t.client.get(URL)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return r.json()


def by_name(t: Town, ids: dict[str, uuid.UUID]) -> dict[str, dict]:  # type: ignore[type-arg]
    names = {str(i): name for name, i in ids.items()}
    return {names[tw["id"]]: tw for tw in got(t)["towers"]}


# S111-AC5 ---------------------------------------------------------------------------------


def test_s111_ac5_the_answer_for_the_specs_three_prices(town: Town) -> None:
    ids = hold(town, "Demo Arches", "Demo Boats", "Demo Carts")
    price(town, ids["Demo Arches"], "80")
    price(town, ids["Demo Boats"], "12.345", TODAY - timedelta(days=5))
    price(town, ids["Demo Carts"], "0.07", TODAY - timedelta(days=1))
    assert got(town) == {
        "rules_version": "storm_v1",
        "as_of": "2026-12-07",
        "falls": ["0.20", "0.35", "0.50"],
        "towers": [
            {
                "id": str(ids["Demo Arches"]),
                "currency": "COIN",
                "price": "80.00",
                "as_of": "2026-12-07",
                "after": ["64.00", "52.00", "40.00"],
                "reason": None,
            },
            {
                "id": str(ids["Demo Boats"]),
                "currency": "COIN",
                "price": "12.345",
                "as_of": "2026-12-02",
                "after": ["9.88", "8.02", "6.17"],
                "reason": None,
            },
            {
                "id": str(ids["Demo Carts"]),
                "currency": "COIN",
                "price": "0.07",
                "as_of": "2026-12-06",
                "after": ["0.0560", "0.0455", "0.0350"],
                "reason": None,
            },
        ],
    }


@pytest.mark.parametrize(
    ("value", "day", "reason"),
    [
        (None, TODAY, "no price stored"),
        ("80", TODAY - timedelta(days=6), "price is older than 5 days"),
        ("80", TODAY + timedelta(days=1), "price date is after the as-of day"),
        ("0", TODAY, "price is not above zero"),
        ("-1", TODAY, "price is not above zero"),
        ("0.0001", TODAY, "price too small to show"),
    ],
)
def test_s111_ac5_no_storm_price_and_why(
    town: Town, value: str | None, day: date, reason: str
) -> None:
    ids = hold(town, "Demo Arches")
    if value is not None:
        price(town, ids["Demo Arches"], value, day)
    assert got(town)["towers"] == [
        {
            "id": str(ids["Demo Arches"]),
            "currency": None,
            "price": None,
            "as_of": None,
            "after": None,
            "reason": reason,
        }
    ]


def test_s111_ac5_towers_come_in_the_worlds_order_and_fresh_as_there(
    town: Town,
) -> None:
    ids = hold(town, "Zebra Socks", "Demo Arches", "apple Carts")
    price(town, ids["Zebra Socks"], "80")
    price(town, ids["apple Carts"], "80", TODAY - timedelta(days=6))
    world = town.client.get("/api/world").json()["towers"]
    storm = got(town)["towers"]
    assert [t["id"] for t in storm] == [t["id"] for t in world]
    assert [t["price"] is None for t in storm] == [
        t["price"]["amount"] is None for t in world
    ]


def test_s111_ac5_no_towers(town: Town) -> None:
    body = got(town)
    assert (body["towers"], body["as_of"]) == ([], "2026-12-07")


def test_s111_ac5_the_practice_town() -> None:
    t = _town(sample=True)
    with t.client:
        body = got(t)
        world = t.client.get("/api/world").json()
    assert body["as_of"] == "2026-12-01"  # the town's written day
    assert [tw["id"] for tw in body["towers"]] == [w["id"] for w in world["towers"]]
    first = body["towers"][0]
    assert (first["id"], first["currency"], first["price"]) == (
        "bmiw",
        "COIN",
        "100.00",
    )
    assert first["after"] == ["80.00", "65.00", "50.00"]


# S111-AC7 (API half) ----------------------------------------------------------------------


def test_s111_ac7_no_total_worth_or_rank_field(town: Town) -> None:
    ids = hold(town, "Demo Arches")
    price(town, ids["Demo Arches"], "80")
    body = got(town)
    assert set(body) == {"rules_version", "as_of", "falls", "towers"}
    assert set(body["towers"][0]) == {
        "id",
        "currency",
        "price",
        "as_of",
        "after",
        "reason",
    }


def test_s111_ac7_nothing_is_written(town: Town) -> None:
    ids = hold(town, "Demo Arches")
    price(town, ids["Demo Arches"], "80")
    before = town.dump()
    with StatementWatcher(town.factory.kw["bind"]) as watch:
        got(town)
    assert watch.statements > 0
    assert town.dump() == before


def test_s111_ac7_signed_out_gets_nothing() -> None:
    t = _town(signed=False)
    with t.client:
        r = t.client.get(URL)
    assert r.status_code == 401
    assert "towers" not in r.text


def test_s111_ac5_a_failure_is_logged_by_type_only(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    class Broken:
        def inputs(self) -> None:
            raise RuntimeError("Demo Arches 80")

    town.client.app.dependency_overrides[get_world_source] = Broken  # type: ignore[attr-defined]
    with caplog.at_level(logging.DEBUG):
        r = town.client.get(URL)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert r.headers["cache-control"] == "no-store"
    assert "storm: failed RuntimeError" in caplog.text
    assert "Demo Arches" not in caplog.text
