"""S108-T2: `due` on `GET /api/whys` and `PUT /api/whys/{id}/look-back`. Criteria: S108-AC1 (served), AC4, AC7, AC8.

The town's clock is moved; a why pinned on 2026-12-07 is due on 2027-06-07 and 2027-12-07. The words are made up.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import event, select, text
from sqlalchemy.orm import Session

from app.api import whys as whys_api
from app.auth.gate import require_owner
from app.models.book import BookPage, LookBack
from app.world.sample_guard import REFUSED
from tests.api.test_s404_holdings_route import COOKIE, FILE_B, Town, _town
from tests.api.whys_town import JSON, URL, current, open_town, pip, post, tower
from tests.auth_helpers import make_session, make_settings
from tests.statement_watch import StatementWatcher

SIX = datetime(2027, 6, 7, 10, 0, tzinfo=UTC)
TWELVE = datetime(2027, 12, 7, 11, 0, tzinfo=UTC)
CLOSED = (409, {"error": "closed"})
NOT_DUE = (409, {"error": "not_due"})


@pytest.fixture()
def town() -> Iterator[Town]:
    with open_town() as t:
        yield t


def at(t: Town, when: datetime) -> None:
    """Months pass: the clock moves and the owner signs in again, as a session lasts 30 days at most."""
    t.clock.now = when
    t.client.cookies.clear()
    with t.factory() as db:
        t.client.cookies.set(COOKIE, make_session(db, make_settings(), now=when))


def look(t: Town, why: str, seal: object = "six", choice: object = "stands"):  # type: ignore[no-untyped-def]
    return t.client.put(f"{URL}/{why}/look-back", json={"seal": seal, "choice": choice})


def said(r) -> tuple[int, dict[str, object]]:  # type: ignore[no-untyped-def]
    assert r.headers["cache-control"] == "no-store"
    return r.status_code, r.json()


def rows(t: Town) -> list[tuple[str, str, date, str]]:
    with t.factory() as db:
        return sorted(
            (r.seal, r.choice, r.answered_on, r.rule_version)
            for r in db.scalars(select(LookBack))
        )


def pages(t: Town) -> dict[str, str | None]:
    return {
        p["page"]: p["opened_on"] for p in t.client.get("/api/book").json()["pages"]
    }


# S108-AC1: the server judges the day ------------------------------------------------------


def test_s108_ac1_the_answer_says_what_is_due(town: Town) -> None:
    made = post(town, pip(town)).json()
    assert made["due"] is None
    for day, seal in (
        (datetime(2027, 6, 6, 21, 59, tzinfo=UTC), None),  # 23:59 in Oslo
        (datetime(2027, 6, 6, 22, 0, tzinfo=UTC), "six"),
        (TWELVE, "twelve"),
    ):
        at(town, day)
        assert current(town)[0]["due"] == seal
    body = town.client.get(URL).json()
    assert (body["rules_version"], body["as_of"]) == ("look_back_v1", "2027-12-07")


def test_s108_ac1_each_why_has_its_own_days(town: Town) -> None:
    first = post(town, pip(town)).json()
    at(town, town.clock.now + timedelta(days=30))
    second = post(town, tower(town, "Demo One AS")["id"]).json()
    at(town, SIX)
    assert {w["id"]: w["due"] for w in current(town)} == {
        first["id"]: "six",
        second["id"]: None,
    }
    assert look(town, first["id"]).status_code == 200
    assert all(w["due"] is None for w in current(town))


# S108-AC4 ---------------------------------------------------------------------------------


@pytest.mark.parametrize("choice", ["stands", "broke", "too_soon"])
def test_s108_ac4_an_answer_is_stored_with_its_day(town: Town, choice: str) -> None:
    why = post(town, pip(town)).json()["id"]
    at(town, SIX)
    assert said(look(town, why, choice=choice)) == (
        200,
        {"answered_on": "2027-06-07", "opened": True},
    )
    assert rows(town) == [("six", choice, date(2027, 6, 7), "look_back_v1")]
    assert current(town)[0]["due"] is None
    at(town, TWELVE)
    assert current(town)[0]["due"] == "twelve"


def _same_day(t: Town, why: str) -> tuple[str, str]:
    at(t, t.clock.now + timedelta(hours=11))  # 23:00 in Oslo, the same day
    return why, "six"


def _next_day(t: Town, why: str) -> tuple[str, str]:
    at(t, t.clock.now + timedelta(hours=12))  # midnight in Oslo
    return why, "six"


def _other_seal(t: Town, why: str) -> tuple[str, str]:
    return why, "twelve"


def _older_why(t: Town, why: str) -> tuple[str, str]:
    post(t, pip(t), why="Zebrafish again")
    return why, "six"


def _unknown(t: Town, why: str) -> tuple[str, str]:
    return str(uuid.uuid4()), "six"


def _not_an_id(t: Town, why: str) -> tuple[str, str]:
    return "Zebrafish", "six"


CASES = {
    "same_day_replaces": (_same_day, 200, None),
    "later_day": (_next_day, 409, "closed"),
    "twelve_too_early": (_other_seal, 409, "not_due"),
    "older_why": (_older_why, 409, "closed"),
    "unknown_why": (_unknown, 404, "not_found"),
    "not_an_id": (_not_an_id, 404, "not_found"),
}


@pytest.mark.parametrize("case", list(CASES))
def test_s108_ac4_replace_and_refuse(town: Town, case: str) -> None:
    """After a first answer: that day another pick replaces it; anything else changes nothing."""
    move, status, error = CASES[case]
    why = post(town, pip(town)).json()["id"]
    at(town, SIX)
    assert look(town, why, choice="stands").status_code == 200
    asked, seal = move(town, why)
    r = look(town, asked, seal, "broke")
    if error is None:
        assert said(r) == (200, {"answered_on": "2027-06-07", "opened": False})
        assert [x[:2] for x in rows(town)] == [("six", "broke")]
    else:
        assert said(r) == (status, {"error": error})
        assert [x[:2] for x in rows(town)] == [("six", "stands")]


def test_s108_ac4_before_and_after_its_time(town: Town) -> None:
    """Nothing before six months; from the twelve-month day the six-month one is over, answered or not."""
    why = post(town, pip(town)).json()["id"]
    at(town, SIX - timedelta(days=1))
    assert said(look(town, why)) == NOT_DUE
    at(town, TWELVE)
    assert said(look(town, why)) == NOT_DUE
    assert rows(town) == [] and pages(town)["look_back"] is None
    assert look(town, why, "twelve").status_code == 200
    at(town, town.clock.now + timedelta(days=400))
    assert current(town)[0]["due"] is None
    assert said(look(town, why, "twelve")) == CLOSED


def test_s108_ac4_two_devices_at_once(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The other device's row lands between the look and the insert: this answer replaces it, as one later would."""
    why = post(town, pip(town)).json()["id"]
    at(town, SIX)
    look(town, why, choice="stands")
    asked: list[int] = []
    scalars = Session.scalars

    def blind_once(self: Session, stmt: object, *a: object, **k: object) -> object:
        if "look_backs" in str(stmt) and not asked:
            asked.append(1)
            return iter(())
        return scalars(self, stmt, *a, **k)  # type: ignore[call-overload]

    monkeypatch.setattr(Session, "scalars", blind_once)
    assert said(look(town, why, choice="broke")) == (
        200,
        {"answered_on": "2027-06-07", "opened": False},
    )
    monkeypatch.undo()
    assert asked == [1]
    assert [x[:2] for x in rows(town)] == [("six", "broke")]


BAD = {
    "empty": b"",
    "not_json": b"Zebrafish",
    "a_list": b"[]",
    "no_choice": b'{"seal": "six"}',
    "odd_choice": b'{"seal": "six", "choice": "Zebrafish"}',
    "odd_seal": b'{"seal": "nine", "choice": "stands"}',
    "a_day_from_the_browser": b'{"seal": "six", "choice": "stands", "answered_on": "2020-01-01"}',
}


@pytest.mark.parametrize("case", list(BAD))
def test_s108_ac4_a_broken_body_stores_nothing(
    town: Town, case: str, caplog: pytest.LogCaptureFixture
) -> None:
    why = post(town, pip(town)).json()["id"]
    at(town, SIX)
    with caplog.at_level(logging.DEBUG):
        r = town.client.put(f"{URL}/{why}/look-back", content=BAD[case], headers=JSON)
    assert said(r) == (422, {"error": "not_valid"})
    assert "Zebrafish" not in caplog.text
    assert rows(town) == []


def test_s108_ac4_size_and_type_are_judged_first(town: Town) -> None:
    url = f"{URL}/{uuid.uuid4()}/look-back"
    big = town.client.put(url, content=b"x" * 8_193, headers=JSON)
    assert said(big) == (413, {"error": "too_big"})
    plain = town.client.put(url, content=b"{}", headers={"Content-Type": "text/plain"})
    assert said(plain) == (422, {"error": "not_valid"})


def test_s108_ac4_his_answer_is_never_logged(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    why = post(town, pip(town)).json()["id"]
    at(town, SIX)
    with caplog.at_level(logging.INFO):
        look(town, why, choice="too_soon")
        with town.factory() as db:
            assert "too_soon" not in repr(db.scalars(select(LookBack)).one())
            db.execute(text("ALTER TABLE look_backs RENAME TO gone"))
            db.commit()
        assert said(look(town, why, choice="too_soon")) == (500, {"error": "failed"})
    ours = [r.getMessage() for r in caplog.records if r.name == "app.api.whys"]
    assert ours == ["look back: stored", "look back: failed OperationalError"]
    assert "too_soon" not in "".join(ours) and why not in "".join(ours)


# S108-AC7 and AC8 -------------------------------------------------------------------------


def test_s108_ac7_first_look_back_opens_page(town: Town) -> None:
    """The first answer opens the page; later ones, for any why, neither open it again nor move its day (AC8)."""
    first = post(town, pip(town)).json()["id"]
    second = post(town, tower(town, "Demo One AS")["id"]).json()["id"]
    assert pages(town)["look_back"] is None
    at(town, SIX)
    assert look(town, first, choice="broke").json()["opened"] is True
    assert pages(town) == {"moods": None, "look_back": "2027-06-07"}
    at(town, town.clock.now + timedelta(days=2))
    assert look(town, second).json() == {"answered_on": "2027-06-09", "opened": False}
    at(town, TWELVE)
    assert look(town, first, "twelve").json()["opened"] is False
    assert pages(town)["look_back"] == "2027-06-07"
    assert town.count(BookPage) == 1


def test_s108_ac7_the_answer_and_the_page_are_one_step(town: Town) -> None:
    """When the page cannot be stored, neither is the answer."""
    why = post(town, pip(town)).json()["id"]
    at(town, SIX)

    def breaks(session: Session) -> None:
        if session.get(BookPage, "look_back"):
            raise ValueError("made up")

    event.listen(town.factory, "before_commit", breaks)
    r = look(town, why)
    event.remove(town.factory, "before_commit", breaks)
    assert said(r) == (500, {"error": "failed"})
    assert rows(town) == [] and pages(town)["look_back"] is None
    assert look(town, why).json()["opened"] is True


def test_s108_ac8_the_page_outlives_the_company(town: Town) -> None:
    why = post(town, tower(town, "Demo One AS")["id"]).json()["id"]
    at(town, SIX)
    look(town, why)
    assert town.upload(FILE_B).status_code == 200  # Demo One is no longer held
    assert pages(town)["look_back"] == "2027-06-07"


# S108-AC10's gate, for this route ---------------------------------------------------------


def test_s108_ac10_a_look_back_is_the_owners_alone() -> None:
    t = _town(signed=False)
    with t.client:
        r = look(t, str(uuid.uuid4()))
    assert (r.status_code, r.json()) == (401, {"detail": "Sign in first"})
    t = _town(sample=True)
    with t.client, StatementWatcher(t.factory.kw["bind"], reads=True) as watch:
        r = look(t, str(uuid.uuid4()))
    assert (r.status_code, r.json()) == (403, REFUSED)
    assert watch.hits == []


def test_s108_ac10_the_route_refuses_sample_mode_on_its_own() -> None:
    def no_session() -> Session:
        raise AssertionError("a session was opened")

    app = FastAPI()
    app.state.cfg = make_settings(sample_mode=True)
    app.state.db_factory = no_session
    app.include_router(whys_api.router)
    app.dependency_overrides[require_owner] = lambda: "owner"
    with TestClient(app) as c:
        r = c.put(f"{URL}/{uuid.uuid4()}/look-back", content=b"{}", headers=JSON)
    assert (r.status_code, r.json()) == (403, REFUSED)
