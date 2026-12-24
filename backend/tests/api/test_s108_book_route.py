"""S108-T1: `GET /api/book` and `PUT /api/book/moods`. Criteria: S108-AC8 (moods half), S108-AC10."""

from __future__ import annotations

import logging
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import event, text
from sqlalchemy.orm import Session

from app.api import book as book_api
from app.auth.gate import require_owner
from app.models.book import BookPage
from app.world.sample_guard import REFUSED
from tests.api.test_s404_holdings_route import Town, _town
from tests.api.whys_town import open_town
from tests.auth_helpers import make_settings
from tests.route_walk import all_routes
from tests.statement_watch import StatementWatcher

BOOK = "/api/book"
MOODS = "/api/book/moods"


@pytest.fixture()
def town() -> Iterator[Town]:
    with open_town() as t:
        yield t


def days(t: Town) -> dict[str, str | None]:
    r = t.client.get(BOOK)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return {p["page"]: p["opened_on"] for p in r.json()["pages"]}


# S108-AC8 ---------------------------------------------------------------------------------


def test_s108_ac8_day_never_changes(town: Town) -> None:
    """Closed, opened, then asked for again days later: the first day stays and only the first call opened it."""
    assert days(town) == {"moods": None, "look_back": None}
    first = town.client.put(MOODS)
    assert (first.status_code, first.headers["cache-control"]) == (200, "no-store")
    assert first.json() == {"opened_on": "2026-12-07", "opened": True}
    town.clock.now += timedelta(days=3)
    assert town.client.put(MOODS).json() == {"opened_on": "2026-12-07", "opened": False}
    assert days(town) == {"moods": "2026-12-07", "look_back": None}
    assert town.count(BookPage) == 1


def test_s108_ac8_the_day_is_the_oslo_day(town: Town) -> None:
    town.clock.now = datetime(2026, 12, 7, 23, 30, tzinfo=UTC)
    assert town.client.put(MOODS).json()["opened_on"] == "2026-12-08"


def test_s108_ac8_another_device_got_there_first(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The row lands between the look and the insert: its day wins, no error, and this call did not open it."""
    town.client.put(MOODS)
    town.clock.now += timedelta(days=3)
    real, looks = Session.get, []

    def blind_once(
        self: Session, entity: object, *args: object, **kw: object
    ) -> object:
        if entity is BookPage:
            looks.append(entity)
            if len(looks) == 1:
                return None
        return real(self, entity, *args, **kw)  # type: ignore[arg-type]

    monkeypatch.setattr(Session, "get", blind_once)
    r = town.client.put(MOODS)
    assert (r.status_code, r.json()) == (
        200,
        {"opened_on": "2026-12-07", "opened": False},
    )
    assert len(looks) == 2
    assert days(town)["moods"] == "2026-12-07"


def test_s108_ac8_a_read_writes_nothing(town: Town) -> None:
    with StatementWatcher(town.factory.kw["bind"]) as watch:
        days(town)
    assert watch.hits == [] and watch.statements > 0


# S108-AC9, the server half: a failure never reads as a closed page or a stored one --------


def test_s108_ac9_a_failed_read_or_save_says_failed(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    with town.factory() as db:
        db.execute(text("ALTER TABLE book_pages RENAME TO gone"))
        db.commit()
    with caplog.at_level(logging.INFO):
        for r in (town.client.get(BOOK), town.client.put(MOODS)):
            assert (r.status_code, r.json()) == (500, {"error": "failed"})
    ours = [r.getMessage() for r in caplog.records if r.name == "app.api.book"]
    assert ours == [
        "book read: failed OperationalError",
        "book: failed OperationalError",
    ]


def test_s108_ac9_a_failed_commit_opens_nothing(town: Town) -> None:
    def breaks(session: Session) -> None:
        if session.get(BookPage, "moods"):
            raise ValueError("made up")

    event.listen(town.factory, "before_commit", breaks)
    r = town.client.put(MOODS)
    event.remove(town.factory, "before_commit", breaks)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert days(town)["moods"] is None


# S108-AC10 --------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "name", ["look_back", "read_mr_market", "MOODS", "moods/x", ""]
)
@pytest.mark.parametrize("method", ["PUT", "POST"])
def test_s108_ac10_only_moods_may_be_asked(town: Town, name: str, method: str) -> None:
    r = town.client.request(method, f"{BOOK}/{name}", follow_redirects=False)
    assert r.status_code in (307, 404, 405)
    assert town.count(BookPage) == 0


def test_s108_ac10_no_other_way_to_write_the_book(town: Town) -> None:
    listed = {
        (getattr(r, "path", ""), m)
        for r in all_routes(town.client.app.routes)  # type: ignore[attr-defined]
        for m in (getattr(r, "methods", None) or ())
        if getattr(r, "path", "").startswith(BOOK)
    }
    assert listed - {(BOOK, "HEAD")} == {(BOOK, "GET"), (MOODS, "PUT")}


def test_s108_ac10_a_body_is_not_read_kept_or_logged(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.DEBUG):
        r = town.client.put(MOODS, json={"page": "look_back", "picks": "Zebrafish"})
    assert r.json() == {"opened_on": "2026-12-07", "opened": True}
    assert days(town)["look_back"] is None
    assert "Zebrafish" not in caplog.text + r.text


def test_s108_ac10_closed_signed_out() -> None:
    t = _town(signed=False)
    with t.client as c:
        for r in (c.get(BOOK), c.put(MOODS)):
            assert (r.status_code, r.json()) == (401, {"detail": "Sign in first"})
    assert t.count(BookPage) == 0


def test_s108_ac10_off_in_sample_mode() -> None:
    """The write guard answers 403 and the read 404. No table is touched."""
    t = _town(sample=True)
    with t.client, StatementWatcher(t.factory.kw["bind"], reads=True) as watch:
        wrote, read = t.client.put(MOODS), t.client.get(BOOK)
    assert (wrote.status_code, wrote.json()) == (403, REFUSED)
    assert (read.status_code, read.json()) == (404, {"detail": book_api.SAMPLE})
    assert watch.hits == []
    assert t.count(BookPage) == 0


def test_s108_ac10_the_route_refuses_sample_mode_on_its_own() -> None:
    def no_session() -> Session:
        raise AssertionError("a session was opened")

    app = FastAPI()
    app.state.cfg = make_settings(sample_mode=True)
    app.state.db_factory = no_session
    app.include_router(book_api.router)
    app.dependency_overrides[require_owner] = lambda: "owner"
    with TestClient(app) as c:
        r = c.put(MOODS)
    assert (r.status_code, r.json()) == (403, REFUSED)
