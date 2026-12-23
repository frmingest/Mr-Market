"""S905-T2: `GET /api/my-data`. Criteria: S905-AC1, AC2, and the copy parts of AC10, AC11 and AC12.

Rows are made up and fill every table (tests/my_data_helpers.py).
"""

from __future__ import annotations

import json
import logging
from collections.abc import Iterator
from datetime import timedelta
from decimal import Decimal
from typing import Any

import pytest
from sqlalchemy import text, update

from app.models.world_facts import Company, Position, PricePoint
from app.records.my_data import store
from app.records.my_data.kinds import KINDS, tables_of
from tests.my_data_helpers import (
    AMOUNT,
    COOKIE,
    MARK,
    START,
    URL,
    Town,
    fill,
    open_town,
    rows_for,
)
from tests.route_walk import all_routes
from tests.statement_watch import StatementWatcher


@pytest.fixture()
def town() -> Iterator[Town]:
    with open_town() as t:
        yield t


def test_s905_ac1_copy_holds_every_row(town: Town) -> None:
    stored = fill(town.factory)
    r = town.client.get(URL)
    assert r.status_code == 200
    assert (
        r.headers["content-disposition"]
        == 'attachment; filename="mr-market-2026-12-24.json"'
    )
    assert r.headers["cache-control"] == "no-store"
    copy = r.json()
    assert copy["made_at"] == START.isoformat()
    assert set(copy["tables"]) == {
        name for name, kind in KINDS.items() if kind in {"mine", "game"}
    }
    assert sum(len(rows) for rows in copy["tables"].values()) == stored > 0
    for table in tables_of("mine", "game"):
        rows = copy["tables"][table.name]
        assert len(rows) == 2
        for row in rows:
            assert list(row) == [c.name for c in table.columns]


def test_s905_ac1_empty_town_copy(town: Town) -> None:
    r = town.client.get(URL)
    assert r.status_code == 200
    assert all(rows == [] for rows in r.json()["tables"].values())


def test_s905_ac1_no_sign_in_record(town: Town) -> None:
    fill(town.factory)
    r = town.client.get(URL)
    copy = r.json()
    assert copy["left_out"] == ["login_failures", "owner_sessions"]
    assert not set(copy["left_out"]) & set(copy["tables"])
    with town.factory() as db:
        for value in db.execute(
            text("select token_hash from owner_sessions")
        ).scalars():
            assert value not in r.text
    cookie = town.client.cookies.get(COOKIE)
    assert cookie is not None
    assert cookie not in r.text


def test_s905_ac2_unknown_is_null_not_zero(town: Town) -> None:
    fill(town.factory)
    tables = town.client.get(URL).json()["tables"]
    for table in tables_of("mine", "game"):
        bare = rows_for(table)[1]
        key = [c.name for c in table.primary_key.columns]
        row = next(
            r for r in tables[table.name] if all(r[k] == str(bare[k]) for k in key)
        )
        for name, value in bare.items():
            assert (row[name] is None) == (value is None), (table.name, name)
    cash = {r["cash"] for r in tables["accounts"]}
    assert cash == {"713.5000000000", None}


def test_s905_ac2_numbers_and_words_as_stored(town: Town) -> None:
    fill(town.factory)
    name = 'Pip "ø" & <b>Søn</b>'
    with town.factory() as db:
        db.execute(update(Position).values(quantity=Decimal("12.5")))
        db.execute(update(PricePoint).values(value=Decimal("101.0123456789")))
        db.execute(update(Company).values(name=name))
        db.commit()
    tables = town.client.get(URL).json()["tables"]
    assert {r["quantity"] for r in tables["positions"]} == {"12.5000000000"}
    assert {r["value"] for r in tables["price_points"]} == {"101.0123456789"}
    assert {r["name"] for r in tables["companies"]} == {name}


def test_s905_ac10_copy_closed_signed_out() -> None:
    with open_town(signed=False) as t:
        fill(t.factory)
        with StatementWatcher(t.engine, reads=True) as watch:
            r = t.client.get(URL)
        assert r.status_code == 401
        assert MARK not in r.text
        assert watch.hits == []
        paths = {getattr(route, "path", None) for route in all_routes(t.app.routes)}
        assert URL in paths


def test_s905_ac10_copy_off_in_sample_mode() -> None:
    with open_town(sample=True) as t:
        fill(t.factory)
        with StatementWatcher(t.engine, reads=True) as watch:
            r = t.client.get(URL)
        assert (r.status_code, r.json()) == (404, {"error": "sample_mode"})
        assert watch.hits == []


def test_s905_ac11_copy_refused_before_reading(town: Town) -> None:
    for _ in range(10):
        assert town.client.get(URL).status_code == 200
    with StatementWatcher(town.engine, reads=True) as watch:
        r = town.client.get(URL)
    assert (r.status_code, r.json()) == (429, {"error": "too_many"})
    assert watch.hits == []
    town.clock.now += timedelta(hours=1)
    assert town.client.get(URL).status_code == 200


def test_s905_ac12_copy_logs_and_errors_hold_no_data(
    town: Town, caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    fill(town.factory)

    def broken(_: Any) -> Any:
        raise RuntimeError(f"row: {MARK} {AMOUNT}")

    with caplog.at_level(logging.DEBUG):
        assert town.client.get(URL).status_code == 200
        monkeypatch.setattr(store, "read_everything", broken)
        r = town.client.get(URL)
        for _ in range(9):
            town.client.get(URL)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert "content-disposition" not in r.headers
    said = "\n".join(f"{m.getMessage()} {m.exc_text or ''}" for m in caplog.records)
    assert "my data copy: saved rows=" in said
    assert "my data copy: failed RuntimeError" in said
    assert "my data copy: too_many" in said
    assert "Lemonade" not in said
    assert "712" not in said


def test_s905_ac1_a_copy_is_one_json_file_with_a_row_a_line(town: Town) -> None:
    stored = fill(town.factory)
    lines = town.client.get(URL).text.splitlines()
    rows = [
        json.loads(x.rstrip(",")) for x in lines if x.startswith("{") and len(x) > 1
    ]
    assert len(rows) == stored
