"""S408-T5: the helper's door and its two routes. Criteria: S408-AC16, AC9, AC10, AC13.

Keys are built from repetition, so none looks like a real secret. Companies and figures are made up.
"""

from __future__ import annotations

import asyncio
import json
import logging
import uuid
from collections.abc import Iterator
from datetime import date, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.auth import helper_key
from app.brain.answer_v1 import SCHEMA
from app.main import create_app
from app.models.genie import GenieReading
from app.models.world_facts import Company
from app.records import genie
from app.records.helper_word import HelperWord, Word, helper_state
from tests.api.library_town import hold, report, year
from tests.api.test_s404_holdings_route import COOKIE, START, Town, _factory
from tests.auth_helpers import make_session, make_settings
from tests.route_walk import all_routes

KEY = "k" * 40
WRONG = "w" * 40
HEADER = "X-Genie-Helper-Key"
NEXT = "/api/genie/helper/next"
CAP = 65_536
MODEL = "qwen3:14b"
LINE = "The business earns from its own work."
NAME = "Pip's Lemonade"
OPEN = {"/health", "/ready", "/version", "/api/auth/login"}
TODAY = date(2026, 12, 7)
SAME = object()


def town(
    key: str | None = KEY, *, sample: bool = False, signed: bool = False
) -> tuple[Town, Any]:
    factory = _factory()
    cfg = make_settings(genie_helper_key=key, sample_mode=sample)
    t = Town(factory, None)  # type: ignore[arg-type]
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


def held(t: Town, *names: str) -> list[uuid.UUID]:
    ids = hold(t, *(names or (NAME,)))
    for n, company in enumerate(ids.values()):
        out = datetime(2026, 3, 20, 7, tzinfo=START.tzinfo)
        report(t, company, f"10{n}", out, year(date(2025, 12, 31)))
    return list(ids.values())


def ask(t: Town, company: uuid.UUID) -> None:
    with t.factory() as db:
        assert genie.ask_one(db, company, TODAY, t.clock.now) == "asked"
        db.commit()


def rows(t: Town) -> list[GenieReading]:
    with t.factory() as db:
        return list(db.scalars(select(GenieReading).order_by(GenieReading.asked_at)))


def poll(
    t: Town, state: str = "ready", model: str = MODEL, key: str | None = KEY
) -> Any:
    headers = {} if key is None else {HEADER: key}
    return t.client.post(NEXT, json={"state": state, "model": model}, headers=headers)


def hand(t: Town, wish: object, body: Any = SAME, key: str = KEY) -> Any:
    if body is SAME:
        body = {"answer": good()}
    content = body if isinstance(body, bytes) else json.dumps(body).encode()
    return t.client.post(
        f"/api/genie/helper/{wish}", content=content, headers={HEADER: key}
    )


def good(text: str = LINE) -> str:
    line = {"text": text, "facts": [1]}
    return json.dumps({"strong": [line], "weak": [], "missing": [], "ask_next": []})


def taken(t: Town) -> str:
    company = held(t)[0]
    ask(t, company)
    r = poll(t)
    assert r.status_code == 200
    return str(r.json()["id"])


def raw(
    app: Any,
    path: str,
    headers: dict[str, str],
    chunks: list[bytes],
    method: str = "POST",
) -> tuple[int, int]:
    """One ASGI request by hand: (status, times the body was asked for)."""
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method,
        "scheme": "https",
        "path": path,
        "raw_path": path.encode(),
        "root_path": "",
        "query_string": b"",
        "headers": [(k.lower().encode(), v.encode()) for k, v in headers.items()],
        "client": ("127.0.0.1", 1),
        "server": ("testserver", 443),
    }
    asked = 0
    status = 0

    async def receive() -> dict[str, Any]:
        nonlocal asked
        if asked >= len(chunks):
            await asyncio.sleep(3600)
        asked += 1
        return {
            "type": "http.request",
            "body": chunks[asked - 1],
            "more_body": asked < len(chunks),
        }

    async def send(message: dict[str, Any]) -> None:
        nonlocal status
        if message["type"] == "http.response.start":
            status = message["status"]

    asyncio.run(asyncio.wait_for(app(scope, receive, send), 30))
    return status, asked


# --- AC16: the door, hostile cases first ---


def _every_route() -> None:
    t, app = town(signed=False)
    seen = 0
    for route in all_routes(app.routes):
        path = getattr(route, "path", "")
        for method in sorted((getattr(route, "methods", None) or {"GET"}) - {"HEAD"}):
            if path.startswith("/api/genie/helper/") or path in OPEN:
                continue
            url = path.replace("{", "x").replace("}", "")
            r = t.client.request(method, url, headers={HEADER: KEY})
            assert r.status_code == 401, (method, path, r.status_code)
            assert r.json() == {"detail": "Sign in first"}
            seen += 1
    assert seen > 15


def _refused(t: Town, headers: dict[str, str]) -> None:
    for path in (NEXT, f"/api/genie/helper/{uuid.uuid4()}"):
        r = t.client.post(
            path, json={"state": "ready", "model": MODEL}, headers=headers
        )
        assert r.status_code == 401, (path, r.status_code)
        assert r.json() == {"detail": "Sign in first"}
        assert r.headers["cache-control"] == "no-store"


def _no_key() -> None:
    t, app = town()
    _refused(t, {})
    _refused(t, {HEADER: ""})
    assert app.state.helper_word.last is None


def _short_key() -> None:
    for short in ("k" * 31, "k", "", " " * 40, None):
        t, _ = town(short)
        _refused(t, {} if short is None else {HEADER: short})
        _refused(t, {HEADER: KEY})


def _wrong_key() -> None:
    t, app = town()
    held(t)
    ask(t, rows_company(t))
    for bad in (WRONG, "k" * 39, "k" * 41, KEY.upper(), "Bearer " + KEY):
        _refused(t, {HEADER: bad})
    r = t.client.post(NEXT + "?key=" + KEY, json={"state": "ready", "model": MODEL})
    assert r.status_code == 401
    _refused(t, {"Authorization": "Bearer " + KEY})
    assert rows(t)[0].state == "asked" and app.state.helper_word.last is None


def rows_company(t: Town) -> uuid.UUID:
    with t.factory() as db:
        return db.scalars(select(Company.id)).one()


def _right_key() -> None:
    for key in (KEY, "k" * 32):
        t, _ = town(key)
        r = poll(t, key=key)
        assert (r.status_code, r.content) == (204, b"")
        assert r.headers["cache-control"] == "no-store"


def _session_only() -> None:
    t, app = town(signed=True)
    held(t)
    ask(t, rows_company(t))
    _refused(t, {})
    _refused(t, {HEADER: WRONG})
    # an id of another shape is not a door at all: the session passes the gate, the route refuses
    for path in ("/api/genie/helper/abc", "/api/genie/helper/" + "A" * 36):
        assert t.client.post(path, json={"failed": "timeout"}).status_code == 401
    assert rows(t)[0].state == "asked" and app.state.helper_word.last is None


def _no_body_read() -> None:
    _, app = town()
    _, shut = town(None)
    big = [b"x" * CAP] * 3
    for application, headers in (
        (app, {}),
        (app, {HEADER: WRONG}),
        (shut, {HEADER: KEY}),
    ):
        for path in (NEXT, f"/api/genie/helper/{uuid.uuid4()}"):
            assert raw(application, path, headers, big) == (401, 0)


def _redirect() -> None:
    t, _ = town()
    for path in (
        NEXT + "/",
        "/" + NEXT,
        "/api/genie/helper/next//",
        "/API/genie/helper/next",
    ):
        r = t.client.post(path, headers={HEADER: KEY}, follow_redirects=False)
        assert r.status_code == 401, (path, r.status_code)
        assert "location" not in r.headers
    for method in ("GET", "PUT", "DELETE"):
        r = t.client.request(method, NEXT, headers={HEADER: KEY})
        assert r.status_code == 401
    t, _ = town(signed=True)
    r = t.client.post(
        NEXT + "/", json={"state": "ready", "model": MODEL}, follow_redirects=True
    )
    assert r.status_code == 401


def _size() -> None:
    t, app = town()
    wish = taken(t)
    path = f"/api/genie/helper/{wish}"
    head = {HEADER: KEY}
    big = [b" " * 40_000, b" " * 40_000, b" " * 40_000]
    for lie in ({"Content-Length": "2"}, {}, {"Content-Length": "999999999"}):
        status, asked = raw(app, path, {**head, **lie}, big)
        assert (status, asked) == (413, 2), (
            lie
        )  # stops at the chunk that passed the cap
    assert hand(t, wish, b" " * (CAP + 1)).status_code == 413
    assert rows(t)[0].state == "running"
    assert t.client.post(NEXT, content=b" " * 2_000, headers=head).status_code == 413
    body = json.dumps({"answer": good()}).encode()
    assert hand(t, wish, body + b" " * (CAP - len(body))).status_code == 204
    assert rows(t)[0].state == "ready"


def _model_name() -> None:
    t, app = town()
    held(t)
    ask(t, rows_company(t))
    for bad in (
        "https://evil.example",
        "a/b",
        "evil.com",
        "<script>",
        "qwen3 14b",
        "q" * 81,
        "",
        "qwen3\n",
        5,
        None,
    ):
        r = poll(t, model=bad)  # type: ignore[arg-type]
        assert r.status_code == 422, bad
        assert r.json() == {"error": "not_valid"}
    for body in (b"", b"[]", b"nope", b'{"state": "ready"}', b"[" * 900, b"\xff"):
        r = t.client.post(NEXT, content=body, headers={HEADER: KEY})
        assert r.status_code == 422, body
    extra = {"state": "ready", "model": MODEL, "say": "x"}
    assert t.client.post(NEXT, json=extra, headers={HEADER: KEY}).status_code == 422
    for state in ("unknown", "asleep", "READY", 1, None, ["ready"]):
        assert poll(t, state=state).status_code == 422, state  # type: ignore[arg-type]
    assert rows(t)[0].state == "asked" and app.state.helper_word.last is None


def _logs() -> None:
    import io

    said = io.StringIO()
    handler = logging.StreamHandler(said)
    root = logging.getLogger()
    before = root.level
    root.addHandler(handler)
    root.setLevel(logging.DEBUG)
    try:
        t, _ = town()
        wish = taken(t)
        _refused(t, {HEADER: WRONG})
        poll(t, model="evil.example")
        assert hand(t, wish, {"answer": good("Planted words here.")}).status_code == 204
        assert hand(t, wish).status_code == 409

        def broken(*_: object) -> None:
            raise RuntimeError(f"{KEY} {NAME} Planted words here.")

        genie_next, genie.next_wish = genie.next_wish, broken  # type: ignore[assignment]
        try:
            r = poll(t)
        finally:
            genie.next_wish = genie_next
        assert (r.status_code, r.json()) == (500, {"error": "failed"})
        assert r.headers["cache-control"] == "no-store"
    finally:
        root.removeHandler(handler)
        root.setLevel(before)
    ours = said.getvalue()
    assert "RuntimeError" in ours
    for secret in (KEY, WRONG, "Lemonade", "Planted words", "evil.example"):
        assert secret not in ours, secret
    assert KEY not in repr(make_settings(genie_helper_key=KEY))


def _sample_town() -> None:
    t, app = town(sample=True)
    _refused(t, {})
    r = poll(t)
    assert r.status_code == 403
    assert hand(t, uuid.uuid4()).status_code == 403
    assert app.state.helper_word.last is None


DOOR = {
    f.__name__.lstrip("_"): f
    for f in (
        _every_route,
        _no_key,
        _short_key,
        _wrong_key,
        _right_key,
        _session_only,
        _no_body_read,
        _redirect,
        _size,
        _model_name,
        _logs,
        _sample_town,
    )
}


@pytest.mark.parametrize("case", DOOR)
def test_s408_ac16_door(case: str) -> None:
    DOOR[case]()


@pytest.mark.parametrize(
    "configured,given,opens",
    [
        (KEY, KEY.encode(), True),
        ("k" * 32, b"k" * 32, True),
        (KEY + "\n", KEY.encode(), True),
        ("k" * 31, b"k" * 31, False),
        (None, b"", False),
        (None, None, False),
        ("", b"", False),
        (" " * 40, b"", False),
        (KEY, None, False),
        (KEY, b"", False),
        (KEY, WRONG.encode(), False),
        (KEY, b"\xff" * 40, False),
    ],
)
def test_s408_ac16_the_key_rule(
    configured: str | None, given: bytes | None, opens: bool
) -> None:
    assert helper_key.opens(configured, given) is opens


def test_s408_ac16_the_setting_is_read_from_the_environment(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GENIE_HELPER_KEY", KEY)
    cfg = make_settings()
    assert cfg.genie_helper_key == KEY and KEY not in repr(cfg)


# --- AC9: when his computer sleeps ---


@pytest.mark.parametrize(
    "after,state,shown",
    [
        (None, None, "unknown"),
        (0, "ready", "ready"),
        (119, "ready", "ready"),
        (120, "ready", "asleep"),
        (3600, "busy", "asleep"),
        (119, "busy", "busy"),
        (1, "no_ollama", "no_ollama"),
        (1, "no_model", "no_model"),
        (120, "no_model", "asleep"),
    ],
)
def test_s408_ac9_waits_what_is_shown(
    after: int | None, state: str | None, shown: str
) -> None:
    word = None if after is None else Word(state, START)  # type: ignore[arg-type]
    assert helper_state(word, START + timedelta(seconds=after or 0)) == shown


def test_s408_ac9_a_hand_in_keeps_the_state_and_moves_the_time() -> None:
    word = HelperWord()
    word.alive(START)
    assert word.last == Word("busy", START)
    word.hear("ready", START)
    later = START + timedelta(minutes=5)
    word.alive(later)
    assert word.last == Word("ready", later)


@pytest.mark.parametrize("state", ["busy", "no_ollama", "no_model"])
def test_s408_ac9_only_ready_gets_a_wish(opened: tuple[Town, Any], state: str) -> None:
    t, app = opened
    held(t)
    ask(t, rows_company(t))
    r = poll(t, state=state)
    assert (r.status_code, r.content) == (204, b"")
    assert rows(t)[0].state == "asked"
    assert app.state.helper_word.last == Word(state, t.clock.now)


def test_s408_ac9_ready_takes_the_oldest_and_only_once(
    opened: tuple[Town, Any],
) -> None:
    t, app = opened
    first, second = held(t, NAME, "Plum Ferry")
    ask(t, second)
    t.clock.now += timedelta(seconds=1)
    ask(t, first)
    r = poll(t)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    body = r.json()
    assert set(body) == {"id", "messages", "schema"}
    assert body["schema"] == SCHEMA
    assert [set(m) for m in body["messages"]] == [{"role", "content"}] * len(
        body["messages"]
    )
    assert "Lemonade" not in r.text and "Plum" not in r.text
    by_id = {str(x.id): x for x in rows(t)}
    assert by_id[body["id"]].company_id == second
    assert (by_id[body["id"]].state, by_id[body["id"]].model) == ("running", MODEL)
    assert poll(t).json()["id"] != body["id"]
    assert poll(t).status_code == 204
    assert app.state.helper_word.last == Word("ready", t.clock.now)


def test_s408_ac9_an_answer_is_a_sign_of_life(opened: tuple[Town, Any]) -> None:
    t, app = opened
    wish = taken(t)
    assert poll(t, state="busy").status_code == 204
    t.clock.now += timedelta(minutes=10)
    assert helper_state(app.state.helper_word.last, t.clock.now) == "asleep"
    assert hand(t, wish).status_code == 204
    assert helper_state(app.state.helper_word.last, t.clock.now) == "busy"


# --- AC10: when it fails ---


def _bad_shape(body: Any) -> Any:
    return body, "bad_shape"


@pytest.mark.parametrize(
    "case",
    [
        ({"failed": "ollama_failed"}, "ollama_failed"),
        ({"failed": "cut_short"}, "cut_short"),
        ({"failed": "timeout"}, "timeout"),
        ({"failed": "bad_shape"}, "bad_shape"),
        _bad_shape({"failed": "restored"}),
        _bad_shape({"failed": "made up words"}),
        _bad_shape({"failed": ["timeout"]}),
        _bad_shape({"answer": "not json"}),
        _bad_shape({"answer": 5}),
        _bad_shape({"answer": None}),
        _bad_shape({"answer": {"strong": []}}),
        _bad_shape({"answer": "[" * 5_000}),
        _bad_shape({"answer": good(), "failed": "timeout"}),
        _bad_shape({"answer": good(), "more": 1}),
        _bad_shape({}),
        _bad_shape([]),
        _bad_shape(b"nope"),
        _bad_shape(b""),
        _bad_shape(b"\xff"),
        _bad_shape(b"[" * 60_000),
    ],
)
def test_s408_ac10_fails(opened: tuple[Town, Any], case: tuple[Any, str]) -> None:
    body, reason = case
    t, _ = opened
    wish = taken(t)
    r = hand(t, wish, body)
    assert (r.status_code, r.content) == (204, b"")
    assert r.headers["cache-control"] == "no-store"
    assert [(x.state, x.reason, x.lines) for x in rows(t)] == [("failed", reason, None)]
    assert hand(t, wish).status_code == 409  # it failed at once, for good
    assert poll(t).status_code == 204  # only a press asks again


def test_s408_ac10_fails_after_thirty_minutes(opened: tuple[Town, Any]) -> None:
    t, _ = opened
    wish = taken(t)
    t.clock.now += timedelta(minutes=30, seconds=1)
    r = hand(t, wish)
    assert (r.status_code, r.json()) == (409, {"error": "not_waiting"})
    assert [(x.state, x.reason) for x in rows(t)] == [("failed", "timeout")]


def test_s408_ac10_fails_and_the_older_reading_stays(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    wish = taken(t)
    assert hand(t, wish, {"answer": json.loads(good())}).status_code == 204
    with t.factory() as db:
        old = db.scalars(select(GenieReading)).one()
        old.facts_hash = "0" * 64  # older figures, so it may be asked again
        db.commit()
    t.clock.now += timedelta(minutes=1)
    ask(t, rows_company(t))
    again = poll(t).json()["id"]
    assert hand(t, again, {"failed": "ollama_failed"}).status_code == 204
    assert [x.state for x in rows(t)] == ["ready", "failed"]


def test_s408_ac10_fails_for_a_wish_that_is_not_waiting(
    opened: tuple[Town, Any],
) -> None:
    t, _ = opened
    held(t)
    ask(t, rows_company(t))
    for wish in (uuid.uuid4(), rows(t)[0].id):  # unknown, and asked but not taken
        for body in ({"answer": good()}, {"failed": "timeout"}, b"nope"):
            assert hand(t, wish, body).status_code == 409
    assert rows(t)[0].state == "asked"


# --- AC13: a late answer after a delete ---


def test_s408_ac13_late_answer_after_delete_is_thrown_away() -> None:
    t, _ = town(signed=True)
    wish = taken(t)
    assert t.client.delete("/api/my-data?confirm=true").status_code == 200
    r = hand(t, wish)
    assert (r.status_code, r.json()) == (409, {"error": "not_waiting"})
    assert rows(t) == []
    assert poll(t).status_code == 204
