"""S109-T1: `GET /api/market` and stop following. Criteria: S109-AC6, AC8, AC10 and AC12, at the API.

TestClient, in-memory SQLite, a clock the test moves. Every company and price is made up and distinctive, so a leak
into a log line is visible.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Iterator
from datetime import date, timedelta

import pytest
from sqlalchemy import select, text

from app.jobs import world_frame
from app.models.followed import Followed
from app.models.world_facts import Company, PricePoint
from app.models.world_frames import WorldFrame
from app.world.sample_guard import REFUSED
from tests.api.market_town import TODAY, URL, follow, listed, stop
from tests.api.test_s404_holdings_route import FILE_A, START, Town, _town
from tests.api.whys_town import pip, post
from tests.auth_helpers import make_settings
from tests.statement_watch import StatementWatcher


@pytest.fixture()
def town() -> Iterator[Town]:
    t = _town()
    with t.client:
        yield t


# S109-AC6 ---------------------------------------------------------------------------------


def test_s109_ac6_stop_following_deletes_the_follow_and_keeps_the_prices(
    town: Town,
) -> None:
    gone = follow(town, prices={TODAY: "40"})
    kept = follow(town, "Demo Boats", "DEMO", "US")
    r = stop(town, gone)
    assert (r.status_code, r.content) == (204, b"")
    assert r.headers["cache-control"] == "no-store"
    assert [f["id"] for f in listed(town)] == [kept]
    assert town.count(Followed) == 1
    assert (town.count(Company), town.count(PricePoint)) == (2, 1)


@pytest.mark.parametrize("query", ["", "?confirm=false", "?confirm=TRUE", "?confirm="])
def test_s109_ac6_a_stop_needs_confirm(town: Town, query: str) -> None:
    r = stop(town, follow(town), query)
    assert (r.status_code, r.json()) == (400, {"error": "confirm_needed"})
    assert town.count(Followed) == 1


@pytest.mark.parametrize("bad", [str(uuid.UUID(int=0)), "not-an-id", "%00", "é"])
def test_s109_ac6_an_unknown_follow_is_not_found(town: Town, bad: str) -> None:
    follow(town)
    r = stop(town, bad)
    assert (r.status_code, r.json()) == (404, {"error": "not_found"})
    assert town.count(Followed) == 1


def test_s109_ac6_a_second_stop_is_not_found(town: Town) -> None:
    follow_id = follow(town)
    assert stop(town, follow_id).status_code == 204
    assert stop(town, follow_id).status_code == 404


# What is known of each one (rule 2) ---------------------------------------------------------


def test_s109_t1_none_followed_is_an_empty_list(town: Town) -> None:
    assert listed(town) == []


def test_s109_t1_name_order_market_and_newest_close(town: Town) -> None:
    follow(town, "Zebra Socks", "ZEB", "US")
    follow(town, "apple Carts", "APC.OL", prices={TODAY: "40.0500000000"})
    follow(
        town,
        prices={TODAY - timedelta(days=2): "39", TODAY - timedelta(days=1): "1200"},
    )
    rows = listed(town)
    assert [(r["name"], r["symbol"], r["market"]) for r in rows] == [
        ("apple Carts", "APC.OL", "Oslo"),
        ("Quokka Kites", "QUOKKA.OL", "Oslo"),
        ("Zebra Socks", "ZEB", "US"),
    ]
    assert rows[0]["price"] == {
        "amount": "40.05",
        "currency": "NOK",
        "as_of": "2026-12-07",
        "source": "stored facts: price",
        "reason": None,
    }
    assert (rows[1]["price"]["amount"], rows[1]["price"]["as_of"]) == (
        "1200",
        "2026-12-06",
    )
    assert rows[2]["price"]["amount"] is None
    assert rows[2]["price"]["reason"] == "no price stored"


def test_s109_t1_the_answer_names_its_rule_and_day(town: Town) -> None:
    follow(town, prices={TODAY - timedelta(days=6): "40"})
    r = town.client.get(URL).json()
    assert (r["rules_version"], r["as_of"]) == ("mood_v1", None)
    assert r["followed"][0]["price"]["reason"] == "price is older than 5 days"
    follow(town, "Demo Boats", "DEMO", "US", prices={TODAY - timedelta(days=1): "7"})
    assert town.client.get(URL).json()["as_of"] == "2026-12-06"


# S109-AC8 ---------------------------------------------------------------------------------


def _read_the_town(t: Town) -> tuple[object, object, object]:
    assert world_frame.run(t.factory, START, make_settings()) == world_frame.OK
    with t.factory() as db:
        frame = db.scalars(select(WorldFrame)).one()
        payload = frame.payload
        db.delete(frame)
        db.commit()
    world = t.client.get("/api/world").json()
    return world, t.client.get("/api/whys").json(), payload


def test_s109_ac8_world_unchanged(town: Town) -> None:
    assert town.upload(FILE_A).status_code == 200
    assert post(town, pip(town)).status_code == 201
    before = _read_the_town(town)
    follow(town, prices={TODAY: "40"})
    follow(town, "Zebra Socks", "ZEB", "US")
    assert _read_the_town(town) == before


def test_s109_ac8_a_read_writes_nothing(town: Town) -> None:
    follow(town, prices={TODAY: "40"})
    with town.factory() as db:
        engine = db.get_bind()
    with StatementWatcher(engine) as seen:  # type: ignore[arg-type]
        listed(town)
    assert seen.hits == []


# S109-AC10 --------------------------------------------------------------------------------


def test_s109_ac10_followed_then_held(town: Town) -> None:
    """The upload makes its own row for the company; the equal price symbol tells they are one."""
    follow(town, "Pip's Lemonade", "PIP.OL")
    follow(town)
    assert [r["held"] for r in listed(town)] == [False, False]
    assert town.upload(FILE_A).status_code == 200
    with town.factory() as db:  # S406's lookup finds the symbol
        row = next(
            c for c in db.scalars(select(Company)) if c.name == "Pip's Lemonade ASA"
        )
        row.price_symbol = "PIP.OL"
        db.commit()
    assert [(r["name"], r["held"]) for r in listed(town)] == [
        ("Pip's Lemonade", True),
        ("Quokka Kites", False),
    ]


def test_s109_ac10_an_unknown_symbol_never_matches_another(town: Town) -> None:
    """Held companies with no symbol yet do not make a followed one without a symbol look held."""
    follow(town)
    assert town.upload(FILE_A).status_code == 200
    with town.factory() as db:
        db.execute(text("UPDATE companies SET price_symbol = NULL"))
        db.commit()
    assert [(r["symbol"], r["held"]) for r in listed(town)] == [(None, False)]


def test_s109_ac10_the_same_row_held_without_a_symbol_is_held(town: Town) -> None:
    """An upload that moves the followed row itself to an unknown market clears its symbol."""
    assert town.upload(FILE_A).status_code == 200
    with town.factory() as db:
        row = db.scalars(select(Company)).first()
        assert row is not None and row.price_symbol is None
        db.add(Followed(company_id=row.id, followed_at=START))
        db.commit()
    assert [(r["symbol"], r["held"]) for r in listed(town)] == [(None, True)]


# S109-AC12 --------------------------------------------------------------------------------


def test_s109_ac12_signed_out_is_closed() -> None:
    t = _town(signed=False)
    with t.client:
        assert t.client.get(URL).status_code == 401
        assert stop(t, str(uuid.UUID(int=0))).status_code == 401


def test_s109_ac12_the_sample_town_has_no_marketplace() -> None:
    t = _town(sample=True)
    with t.client:
        follow_id = follow(t)
        with t.factory() as db:
            engine = db.get_bind()
        with StatementWatcher(engine, reads=True) as seen:  # type: ignore[arg-type]
            assert t.client.get(URL).status_code == 404
            r = stop(t, follow_id)
        assert (r.status_code, r.json()) == (403, REFUSED)
        assert seen.hits == []
        assert t.count(Followed) == 1


def test_s109_ac12_logs_hold_outcomes_only(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    follow_id = follow(town, prices={TODAY: "4113"})
    with caplog.at_level(logging.DEBUG):
        listed(town)
        stop(town, follow_id, "")
        stop(town, follow_id)
        stop(town, follow_id)
        with town.factory() as db:
            db.execute(text("DROP TABLE followed"))
            db.commit()
        assert town.client.get(URL).json() == {"error": "failed"}
        assert stop(town, follow_id).status_code == 500
    ours = [r.getMessage() for r in caplog.records if r.name == "app.api.market"]
    assert ours == [
        "market stop: confirm_needed",
        "market stop: stopped",
        "market stop: not_found",
        "market read: failed OperationalError",
        "market stop: failed OperationalError",
    ]
    app_lines = "\n".join(
        r.getMessage() for r in caplog.records if r.name.startswith("app.")
    )
    for secret in ("Quokka", "QUOKKA", "4113"):
        assert secret not in app_lines


def test_s109_t1_the_day_is_oslos(town: Town) -> None:
    """23:30 UTC on the 12th is the 13th in Oslo: a close of the 7th is six days old by then."""
    follow(town, prices={date(2026, 12, 7): "40"})
    town.clock.now = START.replace(day=12, hour=22, minute=30)
    assert listed(town)[0]["price"]["amount"] == "40"
    town.clock.now = START.replace(day=12, hour=23, minute=30)
    assert listed(town)[0]["price"]["amount"] is None
