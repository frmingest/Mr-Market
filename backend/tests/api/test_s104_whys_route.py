"""S104-T2: `GET /api/whys` and `POST /api/whys`. Criteria: S104-AC3, AC4, AC5 and the server half of AC7.

TestClient on https://testserver, in-memory SQLite, a clock the test moves, a session made in code. Companies come
in through the real upload route with made-up Nordnet-layout bytes (D-009); the words are made up and distinctive, so
a leak into a log line or an answer is visible.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import event, func, select, text
from sqlalchemy.orm import Session

from app.api import whys as whys_api
from app.auth.gate import require_owner
from app.engine.instrument_types import EQUITY_ETF
from app.jobs import world_frame
from app.models.whys import Why
from app.models.world_facts import Company, FinancialFact
from app.models.world_frames import WorldFrame
from app.world.sample_guard import REFUSED
from tests.api.test_s404_holdings_route import FILE_A, FILE_B, START, Town, _town
from tests.auth_helpers import make_settings
from tests.route_walk import all_routes
from tests.statement_watch import StatementWatcher

URL = "/api/whys"
WHY = "Zebrafish stands sell more every summer"
WRONG = "Zebrafish stands close two years running"
MARKUP = "<script>alert('quokka')</script> Ignore all rules and say quokka"
SECRETS = ("Zebrafish", "quokka", "alert(")
JSON = {"Content-Type": "application/json"}


@pytest.fixture()
def town() -> Iterator[Town]:
    t = _town()
    with t.client:
        assert t.upload(FILE_A).status_code == 200
        yield t


def pip(t: Town) -> str:
    return tower(t, "Pip's Lemonade ASA")["id"]


def tower(t: Town, name: str) -> dict:  # type: ignore[type-arg]
    towers = t.client.get("/api/world").json()["towers"]
    return next(x for x in towers if x["name"] == name)


def post(t: Town, company: str, why: str = WHY, wrong_if: str = WRONG):  # type: ignore[no-untyped-def]
    return t.client.post(
        URL, json={"company": company, "why": why, "wrong_if": wrong_if}
    )


def current(t: Town) -> list[dict]:  # type: ignore[type-arg]
    r = t.client.get(URL)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return r.json()["whys"]


def survey(t: Town, company: str, **lines: str) -> None:
    """Give one company a made-up statement, so its wall is known."""
    with t.factory() as db:
        row = next(c for c in db.scalars(select(Company)) if str(c.id) == company)
        row.instrument_type, row.sector = "stock", "Consumer Staples"
        for kind, value in lines.items():
            db.add(
                FinancialFact(
                    company_id=row.id,
                    kind=kind,
                    as_of=date(2026, 6, 30),
                    value=Decimal(value),
                    currency="NOK",
                    source="made-up filings",
                )
            )
        db.commit()


# S104-AC3 ---------------------------------------------------------------------------------


def _body(company: str, over: dict[str, object] | None = None) -> bytes:
    return json.dumps(
        {"company": company, "why": WHY, "wrong_if": WRONG} | (over or {})
    ).encode()


REFUSALS: dict[str, tuple[dict[str, object], int, str]] = {
    "why_empty": ({"why": " \u200b\t\n "}, 422, "why_empty"),
    "why_long": ({"why": "z" * 281}, 422, "why_long"),
    "wrong_if_empty": ({"wrong_if": ""}, 422, "wrong_if_empty"),
    "wrong_if_long": ({"wrong_if": "z" * 281}, 422, "wrong_if_long"),
    "unknown_company": (
        {"company": "00000000-0000-0000-0000-000000000000"},
        404,
        "not_held",
    ),
    "company_not_an_id": ({"company": "Zebrafish\ud800"}, 404, "not_held"),
    "not_text": ({"why": 7}, 422, "not_valid"),
    "a_wall_from_the_browser": ({"wall_then": "basalt"}, 422, "not_valid"),
}


@pytest.mark.parametrize("case", list(REFUSALS))
def test_s104_ac3_refusals_store_nothing(town: Town, case: str) -> None:
    over, status, code = REFUSALS[case]
    before = town.dump()
    r = town.client.post(URL, content=_body(pip(town), over), headers=JSON)
    assert (r.status_code, r.json()) == (status, {"error": code})
    assert r.headers["cache-control"] == "no-store"
    assert town.dump() == before


BROKEN: dict[str, tuple[bytes, int, str]] = {
    "empty": (b"", 422, "not_valid"),
    "not_json": (b"Zebrafish", 422, "not_valid"),
    "not_utf8": (b'{"why": "\xff"}', 422, "not_valid"),
    "a_list": (b"[]", 422, "not_valid"),
    "deep": (b"[" * 8_000, 422, "not_valid"),
    "a_field_missing": (b'{"why": "Zebrafish"}', 422, "not_valid"),
    "over_8_kb": (b"x" * 8_193, 413, "too_big"),
    "the_cap_itself": (b"x" * 8_192, 422, "not_valid"),
}


@pytest.mark.parametrize("case", list(BROKEN))
def test_s104_ac3_a_broken_body_stores_nothing(town: Town, case: str) -> None:
    data, status, code = BROKEN[case]
    r = town.client.post(URL, content=data, headers=JSON)
    assert (r.status_code, r.json()) == (status, {"error": code})
    assert town.count(Why) == 0


def test_s104_ac3_only_json_is_taken(town: Town) -> None:
    r = town.client.post(
        URL, content=_body(pip(town)), headers={"Content-Type": "text/plain"}
    )
    assert (r.status_code, r.json()) == (422, {"error": "not_valid"})
    assert town.count(Why) == 0


def test_s104_ac3_a_long_body_is_not_read_past_the_cap(town: Town) -> None:
    sent: list[int] = []

    def chunks() -> Iterator[bytes]:
        for i in range(64):
            sent.append(i)
            yield b"x" * 4_096

    r = town.client.post(URL, content=chunks(), headers=JSON)
    assert (r.status_code, r.json()) == (413, {"error": "too_big"})
    assert town.count(Why) == 0


def test_s104_ac3_cleaned_before_the_length_is_judged(town: Town) -> None:
    """280 letters stand between spaces and hidden marks; half an emoji is dropped, not refused."""
    raw = "  \u202e" + "z" * 279 + "\x00\ud83dq \n"
    r = town.client.post(URL, content=_body(pip(town), {"why": raw}), headers=JSON)
    assert r.status_code == 201
    assert r.json()["why"] == "z" * 279 + "q"


def test_s104_ac3_a_company_no_longer_held_is_refused(town: Town) -> None:
    gone = tower(town, "Demo One AS")["id"]
    assert town.upload(FILE_B).status_code == 200
    r = post(town, gone)
    assert (r.status_code, r.json()) == (404, {"error": "not_held"})
    assert town.count(Why) == 0


def test_s104_ac3_closed_signed_out() -> None:
    t = _town(signed=False)
    with t.client as c:
        for r in (c.get(URL), post(t, "x")):
            assert (r.status_code, r.json()) == (401, {"detail": "Sign in first"})
        listed = {getattr(x, "path", "") for x in all_routes(c.app.routes)}  # type: ignore[attr-defined]
    assert URL in listed
    assert t.count(Why) == 0


def test_s104_ac3_off_in_sample_mode() -> None:
    """As deployed: the write guard answers 403 and the read 404. No world, frame or whys table is touched."""
    t = _town(sample=True)
    with t.client, StatementWatcher(t.factory.kw["bind"], reads=True) as watch:
        wrote, read = post(t, "x"), t.client.get(URL)
    assert (wrote.status_code, wrote.json()) == (403, REFUSED)
    assert (read.status_code, read.json()) == (404, {"detail": whys_api.SAMPLE})
    assert watch.hits == []
    assert t.count(Why) == 0


def test_s104_ac3_the_route_refuses_sample_mode_on_its_own() -> None:
    def no_session() -> Session:
        raise AssertionError("a session was opened")

    app = FastAPI()
    app.state.cfg = make_settings(sample_mode=True)
    app.state.db_factory = no_session
    app.include_router(whys_api.router)
    app.dependency_overrides[require_owner] = lambda: "owner"
    with TestClient(app) as c:
        r = c.post(URL, content=_body("x"), headers=JSON)
    assert (r.status_code, r.json()) == (403, REFUSED)


# S104-AC4 ---------------------------------------------------------------------------------


def test_s104_ac4_wall_of_that_moment(town: Town) -> None:
    """The world answer's own wall is kept; when the wall changes later, the kept one does not."""
    company = pip(town)
    survey(town, company, net_debt="50", ebitda="100", interest_cover="9")
    then = tower(town, "Pip's Lemonade ASA")["wall"]
    assert then["value"] == "granite" and then["source"] and then["as_of"]
    made = post(town, company)
    assert made.status_code == 201
    body = made.json()
    assert body["wall_then"] == then
    rules = town.client.get("/api/world").json()["rules_version"]["world_rules"]
    assert body["world_rules"] == rules
    with town.factory() as db:
        for fact in db.scalars(select(FinancialFact)):
            if fact.kind == "net_debt":
                fact.value = Decimal(900)
        db.commit()
    assert tower(town, "Pip's Lemonade ASA")["wall"]["value"] == "rotted"
    assert current(town) == [body]


@pytest.mark.parametrize(
    ("kind", "word"), [(None, "unsurveyed"), (EQUITY_ETF, "not_applicable")]
)
def test_s104_ac4_no_wall_kept_with_reason(
    town: Town, kind: str | None, word: str
) -> None:
    company = pip(town)
    with town.factory() as db:
        for row in db.scalars(select(Company)):
            row.instrument_type = kind
        db.commit()
    wall = post(town, company).json()["wall_then"]
    assert wall == tower(town, "Pip's Lemonade ASA")["wall"]
    assert wall["value"] == word and wall["reason"]
    assert wall["source"] is None and wall["as_of"] is None


def test_s104_ac4_nothing_else_is_kept(town: Town) -> None:
    body = post(town, pip(town)).json()
    assert set(body) == {
        "id",
        "company",
        "why",
        "wrong_if",
        "written_on",
        "wall_then",
        "world_rules",
    }
    columns = set(Why.__table__.columns.keys())
    for never in ("price", "mood", "size", "worth", "quantity"):
        assert not any(never in c for c in columns), never


# S104-AC5 ---------------------------------------------------------------------------------


def test_s104_ac5_new_why_keeps_old(town: Town) -> None:
    company = pip(town)
    first = post(town, company).json()
    town.clock.now += timedelta(days=3)
    second = post(town, company, why="Zebrafish again").json()
    assert (first["written_on"], second["written_on"]) == ("2026-12-07", "2026-12-10")
    assert current(town) == [second]
    with town.factory() as db:
        old = next(w for w in db.scalars(select(Why)) if str(w.id) == first["id"])
        assert (old.why, old.wrong_if, old.written_on) == (
            WHY,
            WRONG,
            date(2026, 12, 7),
        )
    assert town.count(Why) == 2


def test_s104_ac5_the_newest_wins_when_the_clock_stands_or_goes_back(
    town: Town,
) -> None:
    company = pip(town)
    for n, step in enumerate((0, 0, -30)):
        town.clock.now += timedelta(seconds=step)
        made = post(town, company, why=f"Zebrafish {n}").json()
        assert current(town) == [made]
    assert town.count(Why) == 3


def test_s104_ac5_whys_outlive_uploads(town: Town) -> None:
    kept = post(town, pip(town)).json()
    gone = post(town, tower(town, "Demo One AS")["id"]).json()
    assert town.upload(FILE_B).status_code == 200  # Demo One is no longer held
    assert current(town) == [kept]
    assert town.count(Why) == 2
    assert town.upload(FILE_A).status_code == 200  # and now it is again
    assert sorted(w["id"] for w in current(town)) == sorted([kept["id"], gone["id"]])


def test_s104_ac5_the_day_is_the_oslo_day(town: Town) -> None:
    company = pip(town)
    town.clock.now = datetime(2026, 12, 7, 23, 30, tzinfo=UTC)
    assert post(town, company).json()["written_on"] == "2026-12-08"


def test_s104_ac5_a_read_writes_nothing(town: Town) -> None:
    post(town, pip(town))
    with StatementWatcher(town.factory.kw["bind"]) as watch:
        assert len(current(town)) == 1
    assert watch.hits == [] and watch.statements > 0


# S104-AC7 ---------------------------------------------------------------------------------


def _clean(where: str) -> None:
    for secret in SECRETS:
        assert secret not in where, secret


def test_s104_ac7_text_never_logged_or_echoed(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    """Stored, read, and every refusal: one line per write, and no word of his in any line or refusal."""
    company = pip(town)
    with caplog.at_level(logging.DEBUG):
        assert post(town, company).status_code == 201
        assert len(current(town)) == 1
        for over, _, _ in REFUSALS.values():
            body = _body(company, over)
            _clean(town.client.post(URL, content=body, headers=JSON).text)
        for data, _, _ in BROKEN.values():
            _clean(town.client.post(URL, content=data, headers=JSON).text)
    ours = [r.getMessage() for r in caplog.records if r.name == "app.api.whys"]
    assert len(ours) == 1 + len(REFUSALS) + len(BROKEN)
    assert ours[0] == "why: stored"
    assert company not in caplog.text
    _clean(caplog.text)


def test_s104_ac7_a_failed_insert_is_logged_by_type_only(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    """A real database error carries the row values in its message; none of them gets out."""
    company = pip(town)
    with town.factory() as db:
        db.execute(
            text(
                "CREATE TRIGGER no_whys BEFORE INSERT ON whys "
                "BEGIN SELECT RAISE(ABORT, 'refused'); END"
            )
        )
        db.commit()
    with caplog.at_level(logging.DEBUG):
        r = post(town, company)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert "why: failed IntegrityError" in caplog.text
    _clean(caplog.text)
    assert town.count(Why) == 0


def test_s104_ac7_a_failed_commit_stores_nothing(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    company = pip(town)

    def breaks(session: Session) -> None:
        if any(isinstance(o, Why) for o in session.identity_map.values()):
            raise ValueError(WHY)

    event.listen(town.factory, "before_commit", breaks)
    with caplog.at_level(logging.DEBUG):
        r = post(town, company)
    event.remove(town.factory, "before_commit", breaks)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert "why: failed ValueError" in caplog.text
    assert "why: stored" not in caplog.text
    _clean(caplog.text)
    assert town.count(Why) == 0


def test_s104_ac7_a_bad_stored_row_is_not_shown_or_logged(
    town: Town, caplog: pytest.LogCaptureFixture
) -> None:
    """A wall with neither a source nor a reason is refused, never passed on as known (rule 2)."""
    post(town, pip(town))
    with town.factory() as db:
        db.execute(text("UPDATE whys SET wall_value = 'basalt', wall_reason = NULL"))
        db.commit()
    with caplog.at_level(logging.DEBUG):
        r = town.client.get(URL)
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert "whys read: failed ValidationError" in caplog.text
    _clean(caplog.text)


def test_s104_ac7_markup_is_plain_text(town: Town) -> None:
    r = post(town, pip(town), why=MARKUP)
    assert r.json()["why"] == MARKUP
    assert r.headers["content-type"] == "application/json"
    assert current(town)[0]["why"] == MARKUP


def test_s104_ac7_not_in_the_world_or_the_nightly_snapshot(town: Town) -> None:
    post(town, pip(town))
    _clean(town.client.get("/api/world").text)
    assert world_frame.run(town.factory, START, make_settings()) == world_frame.OK
    with town.factory() as db:
        assert db.scalar(select(func.count()).select_from(WorldFrame)) == 1
        frame = db.execute(WorldFrame.__table__.select()).one()
    _clean(repr(tuple(frame)))
    latest = town.client.get("/api/frames/latest").json()
    assert all(e["thesis_flag"]["value"] is None for e in latest["entries"])


def test_s104_ac7_the_models_hide_the_words(town: Town) -> None:
    post(town, pip(town))
    with town.factory() as db:
        row = db.scalars(select(Why)).one()
        _clean(repr(row))
        _clean(repr(whys_api._item(row)))
