"""S905-T5: `POST /api/my-data`. Criteria: S905-AC6 to AC9, and the bring-back parts of AC5, AC10, AC11 and AC12."""

from __future__ import annotations

import json
import logging
from collections.abc import Iterator
from datetime import timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest
from httpx import Response
from sqlalchemy import event
from starlette.requests import ClientDisconnect

from app.api import my_data as my_data_api
from app.records.my_data import store
from app.records.my_data.copy_writer import write_copy
from app.records.my_data.kinds import tables_of
from tests.my_data_helpers import (
    MARK,
    OCTETS,
    START,
    URL,
    Town,
    all_rows,
    fill,
    open_town,
    rows_for,
)
from tests.statement_watch import StatementWatcher

CONFIRM = URL + "?confirm=true"
FIRST = Path(__file__).resolve().parents[1] / "fixtures" / "copy_v1.json"


def copy_bytes() -> bytes:
    return write_copy(all_rows(), START)


def bring(t: Town, data: bytes, url: str = CONFIRM, **headers: str) -> Response:
    return t.client.post(url, content=data, headers={**OCTETS, **headers})


@pytest.fixture()
def town() -> Iterator[Town]:
    with open_town() as t:
        yield t


def test_s905_ac6_there_and_back(town: Town) -> None:
    fill(town.factory)
    before, world = town.dump(), town.client.get("/api/world").json()
    first = town.client.get(URL)
    assert town.client.delete(CONFIRM).status_code == 200
    r = bring(town, first.content)
    assert (r.status_code, r.json()) == (
        200,
        {"outcome": "restored", "made_at": START.isoformat()},
    )
    assert r.headers["cache-control"] == "no-store"
    assert town.dump() == before
    town.clock.now += timedelta(minutes=5)
    second = town.client.get(URL)
    assert second.json()["tables"] == first.json()["tables"]
    town.clock.now = START
    assert town.client.get("/api/world").json() == world


@pytest.mark.parametrize("name", ["companies", "accounts"])
def test_s905_ac7_refused_when_not_empty(town: Town, name: str) -> None:
    table = next(t for t in tables_of("mine") if t.name == name)
    with town.factory() as db:
        db.execute(table.insert(), rows_for(table)[:1])
        db.commit()
    before = town.dump()
    r = bring(town, copy_bytes())
    assert (r.status_code, r.json()) == (409, {"error": "not_empty"})
    assert town.dump() == before


def test_s905_ac7_any_record_of_his_refuses(town: Town) -> None:
    """Every table of his counts, also one that points to nothing (SQLite does not check links here)."""
    for table in tables_of("mine"):
        with town.factory() as db:
            db.execute(table.insert(), rows_for(table)[:1])
            db.commit()
        assert bring(town, copy_bytes()).json() == {"error": "not_empty"}, table.name
        with town.factory() as db:
            db.execute(table.delete())
            db.commit()


def test_s905_ac7_game_records_are_replaced(town: Town) -> None:
    with town.factory() as db:
        for table in tables_of("game"):
            rows = rows_for(table)
            db.execute(table.insert(), rows[:1])
        db.commit()
    assert bring(town, copy_bytes()).status_code == 200
    with open_town() as other:
        fill(other.factory)
        want = other.dump()
    got = town.dump()
    assert all(got[t.name] == want[t.name] for t in tables_of("mine", "game"))


def test_s905_ac7_an_upload_while_the_file_came_in_is_kept(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = my_data_api.read_copy

    def slow(data: bytes) -> Any:
        fill(town.factory)
        return real(data)

    monkeypatch.setattr(my_data_api, "read_copy", slow)
    r = bring(town, copy_bytes())
    assert (r.status_code, r.json()) == (409, {"error": "not_empty"})


BAD: dict[str, tuple[bytes, int, str]] = {
    "empty": (b"", 422, "empty"),
    "half": (copy_bytes()[:900], 422, "not_a_copy"),
    "another_file": (b"PK\x03\x04", 422, "not_a_copy"),
    "wrong_value": (copy_bytes().replace(b'"713.5"', b'"many"', 1), 422, "broken_copy"),
}


@pytest.mark.parametrize("case", BAD)
def test_s905_ac8_nothing_stored(town: Town, case: str) -> None:
    data, status, code = BAD[case]
    before = town.dump()
    r = bring(town, data)
    assert (r.status_code, r.json()) == (status, {"error": code})
    assert town.dump() == before


def test_s905_ac8_too_big_or_not_a_file(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert my_data_api.MAX_BYTES == 64 * 1024 * 1024
    data = copy_bytes()
    before = town.dump()
    monkeypatch.setattr(my_data_api, "MAX_BYTES", len(data) - 1)
    r = bring(town, data)
    assert (r.status_code, r.json()) == (413, {"error": "too_big"})
    r = bring(town, data, **{"Content-Type": "text/plain"})
    assert (r.status_code, r.json()) == (415, {"error": "not_a_file"})
    assert town.dump() == before
    monkeypatch.setattr(my_data_api, "MAX_BYTES", len(data))
    assert bring(town, data).status_code == 200


def test_s905_ac9_first_version_copy_comes_back(town: Town) -> None:
    assert bring(town, FIRST.read_bytes()).status_code == 200
    kept = json.loads(FIRST.read_bytes())["tables"]
    tables = town.client.get(URL).json()["tables"]
    for name, rows in tables.items():
        got = [_plain(r) for r in rows]
        want = [
            {**dict.fromkeys(r), **_plain(k)}
            for r, k in zip(rows, kept.get(name, []), strict=True)
        ]
        assert got == want, name


def _plain(row: dict[str, Any]) -> dict[str, Any]:
    """12.5 and 12.5000000000 are one number: the database gives back all ten decimals."""
    numbers = {"cash", "quantity", "value", "low", "middle", "high", "rate"}
    return {
        k: Decimal(v) if k in numbers and v is not None else v for k, v in row.items()
    }


def test_s905_ac9_a_copy_from_before_a_table_and_a_field(town: Town) -> None:
    old = json.loads(copy_bytes())
    del old["tables"]["whys"]
    del old["tables"]["look_backs"]  # they point to whys, and came later (S108)
    for row in old["tables"]["accounts"]:
        del row["cash"]
    assert bring(town, json.dumps(old).encode()).status_code == 200
    tables = town.client.get(URL).json()["tables"]
    assert tables["whys"] == tables["look_backs"] == []
    assert [r["cash"] for r in tables["accounts"]] == [None, None]
    assert len(tables["positions"]) == 2


def test_s905_ac7_bring_back_takes_the_one_lock(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[bool] = []
    monkeypatch.setattr(store, "take_lock", lambda _: asked.append(True))
    assert bring(town, copy_bytes()).status_code == 200
    assert asked == [True]


def test_s905_ac11_a_cut_off_file_is_refused_and_not_counted(
    town: Town, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    async def cut_off(*_: Any) -> None:
        raise ClientDisconnect

    with monkeypatch.context() as patch, caplog.at_level(logging.INFO):
        patch.setattr(my_data_api, "read_capped", cut_off)
        for _ in range(6):
            assert bring(town, copy_bytes()).json() == {"error": "cut_off"}
    assert "my data bring back: cut_off" in caplog.text
    assert bring(town, copy_bytes()).status_code == 200


def test_s905_ac5_bring_back_needs_confirm(town: Town) -> None:
    before = town.dump()
    r = bring(town, copy_bytes(), URL)
    assert (r.status_code, r.json()) == (409, {"error": "confirm_needed"})
    assert town.dump() == before


def test_s905_ac5_a_bring_back_that_fails_part_way_changes_nothing(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    with town.factory() as db:
        for table in tables_of("game"):
            db.execute(table.insert(), rows_for(table)[:1])
        db.commit()
    before = town.dump()

    def fail_on_prices(conn, cursor, statement, parameters, context, many):  # type: ignore[no-untyped-def]
        if statement.startswith("INSERT INTO price_points"):
            raise RuntimeError(f"row: {MARK}")

    event.listen(town.engine, "before_cursor_execute", fail_on_prices)
    with caplog.at_level(logging.DEBUG):
        r = bring(town, copy_bytes())
    event.remove(town.engine, "before_cursor_execute", fail_on_prices)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert town.dump() == before
    said = "\n".join(f"{m.getMessage()} {m.exc_text or ''}" for m in caplog.records)
    assert "my data bring back: failed RuntimeError" in said
    assert "Lemonade" not in said


def test_s905_ac10_bring_back_closed_signed_out() -> None:
    with open_town(signed=False) as t:
        before = t.dump()
        assert bring(t, copy_bytes()).status_code == 401
        assert t.dump() == before


def test_s905_ac10_bring_back_off_in_sample_mode() -> None:
    with open_town(sample=True) as t:
        before = t.dump()
        with StatementWatcher(t.engine, reads=True) as watch:
            assert bring(t, copy_bytes()).status_code == 403
        assert watch.hits == []
        assert t.dump() == before


def test_s905_ac11_deletes_and_bring_backs_share_a_limit(town: Town) -> None:
    for data, _, _ in list(BAD.values()) * 2:
        assert bring(town, data).status_code == 422  # refused tries do not count
    for _ in range(2):
        assert bring(town, copy_bytes()).status_code == 200
        assert town.client.delete(CONFIRM).status_code == 200
    assert bring(town, copy_bytes()).status_code == 200
    before = town.dump()
    with StatementWatcher(town.engine, reads=True) as watch:
        r = bring(town, copy_bytes())
    assert (r.status_code, r.json()) == (429, {"error": "too_many"})
    assert watch.hits == []
    assert town.client.delete(CONFIRM).status_code == 429
    assert town.dump() == before


def test_s905_ac12_bring_back_logs_a_count_only(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.DEBUG):
        for data, _, _ in BAD.values():
            assert "Lemonade" not in bring(town, data).text
        bring(town, copy_bytes())
        bring(town, copy_bytes())
    said = "\n".join(f"{m.getMessage()} {m.exc_text or ''}" for m in caplog.records)
    for line in ("broken_copy", "not_a_copy", "empty", "not_empty", "restored rows="):
        assert f"my data bring back: {line}" in said
    assert "Lemonade" not in said
    assert "713" not in said
