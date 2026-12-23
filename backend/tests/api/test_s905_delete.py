"""S905-T3: `DELETE /api/my-data`. Criteria: S905-AC4, AC5, and the delete parts of AC10, AC11 and AC12."""

from __future__ import annotations

import logging
from collections.abc import Iterator
from datetime import timedelta

import pytest
from sqlalchemy import event
from sqlalchemy.orm import Session

from app.api import holdings as holdings_api
from app.records.my_data import store
from app.records.my_data.kinds import KINDS
from tests.my_data_helpers import MARK, URL, Town, fill, open_town
from tests.statement_watch import StatementWatcher

CONFIRM = URL + "?confirm=true"


@pytest.fixture()
def town() -> Iterator[Town]:
    with open_town() as t:
        fill(t.factory)
        yield t


def test_s905_ac4_nothing_left_but_sign_in(town: Town) -> None:
    before = town.dump()
    assert all(before[name] for name, kind in KINDS.items() if kind in {"mine", "game"})
    r = town.client.delete(CONFIRM)
    assert (r.status_code, r.json()) == (200, {"outcome": "deleted"})
    assert r.headers["cache-control"] == "no-store"
    after = town.dump()
    for name, rows in after.items():
        assert rows == (before[name] if KINDS[name] == "sign_in" else []), name
    assert after["owner_sessions"]
    world = town.client.get("/api/world")  # still signed in, and the town is empty
    assert world.status_code == 200
    assert world.json()["towers"] == []


@pytest.mark.parametrize(
    "url", [URL, URL + "?confirm=false", URL + "?confirm=1", URL + "?confirm="]
)
def test_s905_ac5_no_confirm_no_delete(town: Town, url: str) -> None:
    before = town.dump()
    r = town.client.delete(url)
    assert (r.status_code, r.json()) == (409, {"error": "confirm_needed"})
    assert town.dump() == before


def test_s905_ac5_a_delete_that_fails_part_way_changes_nothing(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    before = town.dump()

    def fail_on_companies(conn, cursor, statement, parameters, context, many):  # type: ignore[no-untyped-def]
        if statement.startswith("DELETE FROM companies"):
            raise RuntimeError(f"row: {MARK}")

    event.listen(town.engine, "before_cursor_execute", fail_on_companies)
    with caplog.at_level(logging.DEBUG):
        r = town.client.delete(CONFIRM)
    event.remove(town.engine, "before_cursor_execute", fail_on_companies)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert town.dump() == before
    said = "\n".join(f"{m.getMessage()} {m.exc_text or ''}" for m in caplog.records)
    assert "my data delete: failed RuntimeError" in said
    assert "Lemonade" not in said


def test_s905_ac10_delete_closed_signed_out() -> None:
    with open_town(signed=False) as t:
        fill(t.factory)
        before = t.dump()
        assert t.client.delete(CONFIRM).status_code == 401
        assert t.dump() == before


def test_s905_ac10_delete_off_in_sample_mode() -> None:
    with open_town(sample=True) as t:
        fill(t.factory)
        before = t.dump()
        with StatementWatcher(t.engine, reads=True) as watch:
            assert t.client.delete(CONFIRM).status_code == 403
        assert watch.hits == []
        assert t.dump() == before


def test_s905_ac11_delete_limit_counts_only_real_tries(town: Town) -> None:
    for _ in range(7):
        assert town.client.delete(URL).status_code == 409
    for _ in range(5):
        assert town.client.delete(CONFIRM).status_code == 200
    fill(town.factory)
    before = town.dump()
    with StatementWatcher(town.engine, reads=True) as watch:
        r = town.client.delete(CONFIRM)
    assert (r.status_code, r.json()) == (429, {"error": "too_many"})
    assert watch.hits == []
    assert town.dump() == before
    assert town.client.get(URL).status_code == 200  # copies have their own limit
    town.clock.now += timedelta(hours=1)
    assert town.client.delete(CONFIRM).status_code == 200


def test_s905_ac12_delete_logs_a_count_only(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.DEBUG):
        town.client.delete(URL)
        town.client.delete(CONFIRM)
    said = "\n".join(m.getMessage() for m in caplog.records)
    assert "my data delete: confirm_needed" in said
    assert "my data delete: deleted rows=" in said
    assert "Lemonade" not in said
    assert "712" not in said


def test_s905_ac4_sign_in_records_are_never_deleted_here(town: Town) -> None:
    session: Session
    with town.factory() as session, pytest.raises(ValueError, match="sign-in"):
        store.delete_kinds(session, "mine", "sign_in")


def test_s905_ac5_delete_and_upload_take_the_one_lock(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The lock itself needs Postgres (tests/postgres); here, that both ask for it before they touch a row."""
    asked: list[str] = []
    monkeypatch.setattr(store, "take_lock", lambda _: asked.append("delete"))
    monkeypatch.setattr(holdings_api, "take_lock", lambda _: asked.append("upload"))
    town.client.delete(CONFIRM)
    assert asked == ["delete"]
    town.client.post(
        "/api/holdings/file",
        content=b"x",
        headers={"Content-Type": "application/octet-stream"},
    )
    assert asked == ["delete", "upload"]
