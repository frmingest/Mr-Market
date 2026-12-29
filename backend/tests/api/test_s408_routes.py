"""S408-T6: the owner's three Genie routes. Criteria: S408-AC2, AC5, AC6 (data), AC11, AC12.

Companies, figures and keys are made up. The key is built from repetition, so it looks like no real secret.
"""

from __future__ import annotations

import io
import json
import logging
import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.brain import banned, lines_v1
from app.frames.build import frame_from_world
from app.main import create_app
from app.records import genie
from app.records.helper_word import Word
from app.world.build import build_world
from app.world.sources import RealSource
from tests.api.library_town import hold, report, year
from tests.api.test_s404_holdings_route import COOKIE, START, Town, _factory
from tests.auth_helpers import make_session, make_settings
from tests.statement_watch import StatementWatcher

KEY = "k" * 40
URL = "/api/genie"
WISHES = "/api/genie/wishes"
OUT = datetime(2026, 3, 20, 7, tzinfo=UTC)
Y25, Y23 = date(2025, 12, 31), date(2023, 12, 31)
PIP, PLUM, PEAR = "Pip's Lemonade", "Plum Ferry", "Pear Mill"
LINE = "The business earns from its own work."
MODEL = "qwen3:14b"
NOW = datetime(2026, 12, 7, 12, tzinfo=UTC)
TODAY = date(2026, 12, 7)


def town(
    key: str | None = KEY, *, sample: bool = False, signed: bool = True
) -> tuple[Town, Any]:
    factory = _factory()
    cfg = make_settings(genie_helper_key=key, sample_mode=sample)
    t = Town(factory, None)  # type: ignore[arg-type]
    t.clock.now = NOW
    app = create_app(cfg, t.clock, db_factory=factory)
    t.client = TestClient(app, base_url="https://testserver")
    if signed:
        with factory() as db:
            t.client.cookies.set(COOKIE, make_session(db, cfg, now=START))
    return t, app


@pytest.fixture()
def opened() -> Iterator[tuple[Town, Any]]:
    t, app = town()
    with t.client:
        yield t, app


def read(t: Town, *names: str, end: date = Y25) -> list[uuid.UUID]:
    ids = list(hold(t, *names).values())
    for company in ids:
        report(t, company, uuid.uuid4().hex[:12], OUT, year(end))
    return ids


def answer(strong: str | None = LINE) -> str:
    lines = [] if strong is None else [{"text": strong, "facts": [1]}]
    return json.dumps({"strong": lines, "weak": [], "missing": [], "ask_next": []})


def take(t: Town) -> genie.Wish:
    with t.factory() as db:
        wish = genie.next_wish(db, MODEL, t.clock.now)
        db.commit()
    assert wish is not None
    return wish


def study(t: Town, company: uuid.UUID, said: str | None = None) -> None:
    assert wish_for(t, company) == (202, {"asked": 1})
    wish = take(t)
    with t.factory() as db:
        assert genie.finish(db, wish.id, said or answer(), t.clock.now) == "ready"
        db.commit()


def post(t: Town, body: Any, **kw: Any) -> tuple[int, Any]:
    if isinstance(body, bytes):
        kw.setdefault("headers", {"Content-Type": "application/json"})
        r = t.client.post(WISHES, content=body, **kw)
    else:
        r = t.client.post(WISHES, json=body, **kw)
    assert r.headers["cache-control"] == "no-store"
    return r.status_code, r.json()


def wish_for(t: Town, company: uuid.UUID) -> tuple[int, Any]:
    return post(t, {"company": str(company)})


def listed(t: Town) -> dict[str, Any]:
    r = t.client.get(URL)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return r.json()


def companies(t: Town) -> dict[str, dict[str, Any]]:
    return {c["name"]: c for c in listed(t)["companies"]}


def reading(t: Town, company: uuid.UUID) -> tuple[int, Any]:
    r = t.client.get(f"{URL}/{company}")
    assert r.headers["cache-control"] == "no-store"
    return r.status_code, r.json()


# --- AC2: who can be studied ---


def _held(**said: str) -> Any:
    def make(t: Town) -> uuid.UUID:
        return hold(t, PIP, **said)[PIP]

    return make


def _can(t: Town) -> uuid.UUID:
    return read(t, PIP)[0]


def _old(t: Town) -> uuid.UUID:
    return read(t, PIP, end=Y23)[0]


def _refused_report(t: Town) -> uuid.UUID:
    company = hold(t, PIP)[PIP]
    report(t, company, "99", OUT)
    return company


def _current(t: Town) -> uuid.UUID:
    company = _can(t)
    study(t, company)
    return company


STATES: dict[str, tuple[Any, str, str | None, int | None]] = {
    "can": (_can, "can", None, 2025),
    "current": (_current, "current", None, 2025),
    "too_old": (_old, "cannot", "too_old", 2023),
    "not_read": (_held(), "cannot", "not_read", None),
    "refused": (_refused_report, "cannot", "refused", None),
    "not_oslo": (_held(exchange="NYSE"), "cannot", "not_oslo", None),
    "fund": (_held(instrument_type="equity_etf"), "cannot", "fund", None),
    "exchange_unknown": (_held(exchange=""), "cannot", "exchange_unknown", None),
}


@pytest.mark.parametrize("case", STATES)
def test_s408_ac2_states(opened: tuple[Town, Any], case: str) -> None:
    t, _ = opened
    make, state, reason, newest = STATES[case]
    company = make(t)
    row = companies(t)[PIP]
    assert row == {
        "id": str(company),
        "name": PIP,
        "state": state,
        "reason": reason,
        "year": newest,
        "reading_on": "2026-12-07" if state == "current" else None,
    }
    if state == "cannot":
        assert wish_for(t, company) == (409, {"error": "cannot"})
    if state == "current":
        assert wish_for(t, company) == (409, {"error": "nothing_new"})
        assert reading(t, company)[0] == 200


def test_s408_ac2_the_list_is_in_name_order_and_says_the_helper(
    opened: tuple[Town, Any],
) -> None:
    t, app = opened
    read(t, PLUM, PIP, PEAR)
    body = listed(t)
    assert set(body) == {"on", "helper", "companies"}
    assert (body["on"], body["helper"]) == (True, "unknown")
    assert [c["name"] for c in body["companies"]] == [PEAR, PIP, PLUM]
    app.state.helper_word.last = Word("no_model", NOW)
    assert listed(t)["helper"] == "no_model"
    app.state.helper_word.last = Word("ready", NOW - timedelta(minutes=2))
    assert listed(t)["helper"] == "asleep"


def test_s408_ac2_the_list_asks_the_same_however_many_are_held(
    opened: tuple[Town, Any],
) -> None:
    """Polled every three seconds while a wish waits."""
    t, _ = opened
    engine = t.factory.kw["bind"]
    study(t, read(t, PIP)[0])
    with StatementWatcher(engine) as one:
        listed(t)
    for company in read(t, PIP + " 2", PLUM, PEAR, "Quince Works"):
        study(t, company)
    with StatementWatcher(engine) as more:
        assert len(listed(t)["companies"]) == 5
    assert more.statements == one.statements
    assert more.statements <= 20


# --- AC5: making a wish ---


def test_s408_ac5_wishes(opened: tuple[Town, Any]) -> None:
    t, _ = opened
    pip, plum, pear = read(t, PIP, PLUM, PEAR)
    study(t, pip)

    assert post(t, {"all": True}) == (202, {"asked": 2})
    seen = companies(t)
    assert [seen[n]["state"] for n in (PIP, PLUM, PEAR)] == [
        "current",
        "asked",
        "asked",
    ]
    assert seen[PLUM]["reading_on"] is None and seen[PEAR]["reading_on"] is None
    assert post(t, {"all": True}) == (202, {"asked": 0})
    assert wish_for(t, plum) == (202, {"asked": 0})

    wish = take(t)  # one after the other
    assert sorted(c["state"] for c in companies(t).values()) == [
        "asked",
        "current",
        "running",
    ]
    with t.factory() as db:
        assert genie.finish(db, wish.id, answer(), t.clock.now) == "ready"
        db.commit()
    assert sorted(c["state"] for c in companies(t).values()) == [
        "asked",
        "current",
        "current",
    ]
    with t.factory() as db:
        assert genie.finish(db, take(t).id, answer(), t.clock.now) == "ready"
        db.commit()
    assert post(t, {"all": True}) == (409, {"error": "nothing_new"})
    assert wish_for(t, pear) == (409, {"error": "nothing_new"})


def test_s408_ac5_with_no_company_there_is_nothing_new(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    assert listed(t)["companies"] == []
    assert post(t, {"all": True}) == (409, {"error": "nothing_new"})
    hold(t, PIP)  # held, but no report
    assert post(t, {"all": True}) == (409, {"error": "nothing_new"})


def test_s408_ac5_a_failed_wish_says_why_and_a_press_asks_again(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    pip = read(t, PIP)[0]
    study(t, pip)
    t.clock.now += timedelta(minutes=1)
    read_again = year(Y25, cash="1")
    report(t, pip, "200", OUT + timedelta(days=1), read_again)
    assert wish_for(t, pip) == (202, {"asked": 1})
    take(t)
    t.clock.now += timedelta(minutes=31)
    row = companies(t)[PIP]
    assert (row["state"], row["reason"], row["reading_on"]) == (
        "failed",
        "timeout",
        "2026-12-07",
    )
    assert reading(t, pip)[0] == 200
    assert wish_for(t, pip) == (202, {"asked": 1})


@pytest.mark.parametrize(
    "body",
    [
        b"",
        b"[]",
        b"{",
        b"{}",
        b'{"all": false}',
        b'{"all": 1}',
        b'{"company": 5}',
        b'{"all": true, "company": "x"}',
        b'{"all": true, "extra": 1}',
        b"[" * 900,
    ],
)
def test_s408_ac5_wishes_of_another_shape_ask_nothing(
    opened: tuple[Town, Any], body: bytes
) -> None:
    t, _ = opened
    read(t, PIP)
    assert post(t, body) == (422, {"error": "not_valid"})
    assert companies(t)[PIP]["state"] == "can"


def test_s408_ac5_wishes_are_json_of_at_most_1_kb_as_received(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    read(t, PIP)
    plain = {"Content-Type": "text/plain"}  # what a form on another page can send
    assert post(t, b'{"all": true}', headers=plain) == (422, {"error": "not_valid"})
    body = b'{"all": true}'
    over = body + b" " * (1025 - len(body))
    assert post(t, over) == (413, {"error": "too_big"})

    def chunks() -> Iterator[bytes]:  # no Content-Length
        yield over[:600]
        yield over[600:]

    r = t.client.post(
        WISHES, content=chunks(), headers={"Content-Type": "application/json"}
    )
    assert (r.status_code, r.json()) == (413, {"error": "too_big"})
    assert companies(t)[PIP]["state"] == "can"
    assert post(t, over[:1024]) == (202, {"asked": 1})


@pytest.mark.parametrize("company", [str(uuid.UUID(int=7)), "not-an-id"])
def test_s408_ac5_a_wish_for_a_company_not_held(
    opened: tuple[Town, Any], company: str
) -> None:
    t, _ = opened
    read(t, PIP)
    assert post(t, {"company": company}) == (404, {"error": "not_held"})


# --- AC6: a reading's data ---


def test_s408_ac6_a_reading(opened: tuple[Town, Any]) -> None:
    t, _ = opened
    pip = read(t, PIP)[0]
    assert reading(t, pip) == (404, {"error": "no_reading"})
    said = json.dumps(
        {
            "strong": [{"text": LINE, "facts": [1]}, {"text": "Buy 5.", "facts": [1]}],
            "weak": [],
            "missing": [],
            "ask_next": [{"text": "What do the notes say?", "facts": []}],
        }
    )
    study(t, pip, said)
    status, body = reading(t, pip)
    assert status == 200
    facts = body.pop("facts")
    assert body == {
        "made_on": "2026-12-07",
        "model": MODEL,
        "current": True,
        "older": False,
        "left_out": 1,
        "parts": {
            "strong": [{"text": LINE, "facts": [1]}],
            "weak": [],
            "missing": [],
            "ask_next": [{"text": "What do the notes say?", "facts": []}],
        },
    }
    assert facts[0] == {
        "number": 1,
        "text": "Operating profit, year to 2025-12-31: 70 million NOK",
        "known": True,
    }
    assert [f["number"] for f in facts] == list(range(1, len(facts) + 1))


def test_s408_ac6_a_reading_from_other_facts_is_older_and_may_be_asked_again(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    pip = read(t, PIP)[0]
    study(t, pip)
    report(t, pip, "200", OUT + timedelta(days=1), year(Y25, cash="1"))
    body = reading(t, pip)[1]
    assert (body["current"], body["older"]) == (False, True)
    row = companies(t)[PIP]
    assert (row["state"], row["reading_on"]) == ("can", "2026-12-07")


def test_s408_ac6_a_reading_past_18_months_is_older_and_stays(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    pip = read(t, PIP)[0]
    study(t, pip)
    t.clock.now = datetime(2027, 7, 2, 12, tzinfo=UTC)
    with t.factory() as db:
        t.client.cookies.set(
            COOKIE,
            make_session(db, make_settings(genie_helper_key=KEY), now=t.clock.now),
        )
    body = reading(t, pip)[1]
    assert (body["current"], body["older"]) == (False, True)
    row = companies(t)[PIP]
    assert (row["state"], row["reason"], row["reading_on"]) == (
        "cannot",
        "too_old",
        "2026-12-07",
    )


def test_s408_ac6_no_strong_or_weak_line_is_not_current_and_not_older(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    pip = read(t, PIP)[0]
    study(t, pip, answer(None))
    body = reading(t, pip)[1]
    assert (body["current"], body["older"]) == (False, False)
    assert companies(t)[PIP]["state"] == "can"


def test_s408_ac6_a_reading_only_of_a_company_held(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    for company in (str(uuid.UUID(int=7)), "not-an-id"):
        r = t.client.get(f"{URL}/{company}")
        assert (r.status_code, r.json()) == (404, {"error": "not_held"})


@pytest.mark.parametrize("missing", ["list", "prompt"])
def test_s408_ac6_nothing_is_shown_or_asked_without_the_list_or_the_question(
    opened: tuple[Town, Any],
    missing: str,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Any,
) -> None:
    t, _ = opened
    pip, plum = read(t, PIP, PLUM)
    study(t, pip)
    gone = tmp_path / "gone"
    if missing == "list":
        monkeypatch.setattr(banned, "LIST_PATH", gone)
    else:
        monkeypatch.setattr(lines_v1, "PROMPT_PATH", gone)
    failed = (500, {"error": "failed"})
    assert reading(t, pip) == failed
    r = t.client.get(URL)
    assert (r.status_code, r.json()) == failed
    assert wish_for(t, plum) == failed


# --- AC11: off until he turns it on ---


@pytest.mark.parametrize("key", [None, "", "k" * 31])
def test_s408_ac11_off(key: str | None) -> None:
    t, app = town()
    with t.client:
        pip, _ = read(t, PIP, PLUM)
        study(t, pip)
        app.state.cfg.genie_helper_key = key
        body = listed(t)
        assert body["on"] is False
        assert len(body["companies"]) == 2
        assert reading(t, pip)[0] == 200
        for wish in ({"all": True}, {"company": str(pip)}):
            assert post(t, wish) == (409, {"error": "off"})
        assert companies(t)[PLUM]["state"] == "can"


def test_s408_ac11_a_key_of_32_turns_it_on() -> None:
    t, _ = town("k" * 32)
    with t.client:
        assert listed(t)["on"] is True


def test_s408_ac11_signed_out() -> None:
    t, _ = town(signed=False)
    with t.client:
        pip = read(t, PIP)[0]
        for r in (
            t.client.get(URL),
            t.client.get(f"{URL}/{pip}"),
            t.client.post(WISHES, json={"all": True}),
            t.client.get(URL, headers={"X-Genie-Helper-Key": KEY}),
        ):
            assert (r.status_code, r.json()) == (401, {"detail": "Sign in first"})
            assert r.headers["cache-control"] == "no-store"
        with t.factory() as db:
            assert genie.next_wish(db, MODEL, t.clock.now) is None


def test_s408_ac11_sample_town_reads_404_writes_403() -> None:
    t, _ = town(sample=True)
    with t.client:
        pip = read(t, PIP)[0]
        engine = t.factory.kw["bind"]
        with StatementWatcher(engine, reads=True):
            for r in (t.client.get(URL), t.client.get(f"{URL}/{pip}")):
                assert r.status_code == 404
                assert r.json() == {"detail": "No Genie in sample mode"}
                assert r.headers["cache-control"] == "no-store"
            r = t.client.post(WISHES, json={"all": True})
        assert r.status_code == 403
        assert r.headers["cache-control"] == "no-store"


def test_s408_ac11_logs_and_answers_hold_no_key_company_fact_or_answer(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    said = io.StringIO()
    handler = logging.StreamHandler(said)
    handler.addFilter(lambda r: r.name.startswith("app."))  # not the test's own client
    root = logging.getLogger()
    before = root.level
    root.addHandler(handler)
    root.setLevel(logging.DEBUG)
    try:
        t, _ = town()
        with t.client:
            pip, plum = read(t, PIP, PLUM)
            study(t, pip)
            answered = [listed(t), reading(t, pip), post(t, {"all": True})]
            post(t, {"company": str(pip)})
            post(t, b"Planted words here.")

            def broken(*_: object) -> None:
                raise RuntimeError(f"{KEY} {PIP} {plum} {LINE}")

            for name in ("studies", "one_reading", "ask_all"):
                monkeypatch.setattr(genie, name, broken)
            failed = (500, {"error": "failed"})
            r = t.client.get(URL)
            assert (r.status_code, r.json()) == failed
            assert reading(t, pip) == failed
            assert post(t, {"all": True}) == failed
    finally:
        root.removeHandler(handler)
        root.setLevel(before)
    ours = said.getvalue()
    assert "RuntimeError" in ours
    for secret in (KEY, "Lemonade", "Plum", str(pip), str(plum), LINE, "Planted",
                   "Operating profit", "70 million"):  # fmt: skip
        assert secret not in ours, secret
    assert KEY not in json.dumps(answered)


# --- AC12: an opinion, never a fact ---


def _built(t: Town) -> dict[str, bytes]:
    out = {}
    for path in ("/api/world", "/api/marks", "/api/book"):
        r = t.client.get(path)
        assert r.status_code == 200, path
        out[path] = r.content
    with t.factory() as db:  # as the nightly job builds it
        world = build_world(RealSource(db, today=lambda: TODAY).inputs())
        out["frame"] = frame_from_world(world, TODAY).model_dump_json().encode()
    return out


def test_s408_ac12_world_unchanged(opened: tuple[Town, Any]) -> None:
    t, _ = opened
    pip, plum, pear = read(t, PIP, PLUM, PEAR)
    without = _built(t)

    study(t, pip)
    assert wish_for(t, plum) == (202, {"asked": 1})
    wish = take(t)
    with t.factory() as db:
        assert genie.fail(db, wish.id, "ollama_failed", t.clock.now)
        db.commit()
    assert wish_for(t, pear) == (202, {"asked": 1})
    assert sorted(c["state"] for c in companies(t).values()) == [
        "asked",
        "current",
        "failed",
    ]
    assert _built(t) == without
