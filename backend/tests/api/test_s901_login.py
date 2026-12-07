"""S901-T5: login, logout and me. Criteria: S901-AC1, AC5, AC6, AC7, AC10.

TestClient on https://testserver, SQLite, a fake clock, a low-cost hash. The passphrases here are made up for tests.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import passphrase
from app.main import create_app
from app.models import Base
from app.models.owner_auth import LoginFailure, OwnerSession
from tests.auth_helpers import TEST_SECRET, make_session, make_settings

START = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
COOKIE = "__Host-mm_session"
RIGHT = "a long enough passphrase"
TEST_PASS = "a test only passphrase"
WRONG = "not the passphrase at all"
HASH = passphrase.hash_passphrase(RIGHT, n=16)


class Clock:
    def __init__(self) -> None:
        self.now = START

    def __call__(self) -> datetime:
        return self.now


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


@pytest.fixture()
def clock() -> Clock:
    return Clock()


def _client(factory, clock, **over):  # type: ignore[no-untyped-def]
    cfg = make_settings(owner_passphrase_hash=HASH, **over)
    app = create_app(cfg, clock, db_factory=factory)
    return cfg, TestClient(
        app, base_url="https://testserver", raise_server_exceptions=False
    )


@pytest.fixture()
def made(factory, clock):  # type: ignore[no-untyped-def]
    return _client(factory, clock)


def _login(c: TestClient, pw: object, ip: str = "1.1.1.1"):  # type: ignore[no-untyped-def]
    return c.post(
        "/api/auth/login", json={"passphrase": pw}, headers={"X-Forwarded-For": ip}
    )


def _failures(factory) -> int:  # type: ignore[no-untyped-def]
    with factory() as db:
        return len(db.scalars(select(LoginFailure)).all())


def test_s901_ac1_host_cookie(made, factory) -> None:  # type: ignore[no-untyped-def]
    cfg, c = made
    r = _login(c, RIGHT)
    assert r.status_code == 204
    cookie = r.headers["set-cookie"]
    assert cookie.startswith(f"{COOKIE}=")
    low = cookie.lower()
    assert "httponly" in low and "secure" in low and "samesite=strict" in low
    assert "path=/" in low and "domain" not in low
    assert f"max-age={cfg.session_max_age_hours * 3600}" in low
    assert r.headers["cache-control"] == "no-store"
    assert c.get("/api/auth/me").status_code == 204
    with factory() as db:
        assert len(db.scalars(select(OwnerSession)).all()) == 1


def test_s901_ac1_wrong_empty_same_401(made, factory) -> None:  # type: ignore[no-untyped-def]
    _, c = made
    seen = []
    for body in (WRONG, "", "x" * 1025):
        r = _login(c, body)
        seen.append((r.status_code, r.json(), "set-cookie" in r.headers))
    assert seen == [(401, {"detail": "That did not work"}, False)] * 3
    assert _failures(factory) == 3


@pytest.mark.parametrize(
    "kwargs",
    [
        {"content": b"not json"},
        {"content": b"[]"},
        {"content": b"{}"},
        {"json": {"passphrase": 5}},
        {"json": {"passphrase": None}},
        {"json": {"passphrase": ["a"]}},
        {"content": b"\xff\xfe"},
        {"content": b""},
        {"content": b'{"passphrase":"' + b"a" * 20000 + b'"}'},
    ],
)
def test_s901_ac1_malformed_is_counted_failure(made, factory, kwargs) -> None:  # type: ignore[no-untyped-def]
    _, c = made
    r = c.post("/api/auth/login", **kwargs)
    assert r.status_code == 401 and r.json() == {"detail": "That did not work"}
    assert "set-cookie" not in r.headers
    assert _failures(factory) == 1


def test_s901_ac1_limit_of_1024_chars_passes_the_parse(made, factory) -> None:  # type: ignore[no-untyped-def]
    _, c = made
    assert (
        _login(c, "x" * 1024).status_code == 401
    )  # wrong, but parsed: still one failure
    assert _failures(factory) == 1


def test_s901_ac5_caller_limit(factory, clock) -> None:  # type: ignore[no-untyped-def]
    _, c = _client(factory, clock)
    for _ in range(5):
        assert _login(c, WRONG).status_code == 401
    r = _login(c, RIGHT)  # even the right one
    assert r.status_code == 429
    body = r.json()
    assert body["retry_after_seconds"] == 900
    assert r.headers["retry-after"] == "900"
    assert "set-cookie" not in r.headers
    assert _login(c, RIGHT, ip="2.2.2.2").status_code == 204  # another caller is fine
    clock.now += timedelta(minutes=15, seconds=1)
    assert _login(c, RIGHT).status_code == 204


def test_s901_ac5_global_never_resets(factory, clock) -> None:  # type: ignore[no-untyped-def]
    _, c = _client(factory, clock, login_limit_all=4)
    for i in range(4):
        _login(c, WRONG, ip=f"3.3.3.{i}")
    assert _login(c, RIGHT, ip="9.9.9.9").status_code == 429
    clock.now += timedelta(minutes=5)
    assert (
        _login(c, RIGHT, ip="9.9.9.9").status_code == 429
    )  # still locked: no success resets it
    clock.now += timedelta(minutes=11)
    assert _login(c, RIGHT, ip="9.9.9.9").status_code == 204


def test_s901_ac5_429_not_counted_no_hash(factory, clock, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    _, c = _client(factory, clock)
    for _ in range(5):
        _login(c, WRONG)
    calls: list[int] = []
    real = passphrase.verify_passphrase
    monkeypatch.setattr(
        "app.api.auth.verify_passphrase",
        lambda *a, **k: calls.append(1) or real(*a, **k),
    )
    for _ in range(3):
        assert _login(c, WRONG).status_code == 429
    assert calls == []
    assert _failures(factory) == 5


def test_s901_ac5_hash_runs_in_threadpool(factory, clock, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    import threading

    _, c = _client(factory, clock)
    names: list[str] = []
    real = passphrase.verify_passphrase

    def spy(*a, **k):  # type: ignore[no-untyped-def]
        names.append(threading.current_thread().name)
        return real(*a, **k)

    monkeypatch.setattr("app.api.auth.verify_passphrase", spy)
    _login(c, RIGHT)
    assert names and names[0] != threading.main_thread().name


def test_s901_ac6_signout_deletes_row(made, factory) -> None:  # type: ignore[no-untyped-def]
    _, c = made
    _login(c, RIGHT)
    token = c.cookies.get(COOKIE)
    r = c.post("/api/auth/logout")
    assert r.status_code == 204
    assert f"{COOKIE}=" in r.headers["set-cookie"]
    assert "max-age=0" in r.headers["set-cookie"].lower()
    with factory() as db:
        assert db.scalars(select(OwnerSession)).all() == []
    c.cookies.set(COOKIE, token)  # an old copy of the cookie no longer works
    assert c.get("/api/auth/me").status_code == 401
    assert c.post("/api/auth/logout").status_code == 401


def test_s901_ac6_me_without_session_401(made) -> None:  # type: ignore[no-untyped-def]
    _, c = made
    assert c.get("/api/auth/me").status_code == 401
    assert c.post("/api/auth/logout").status_code == 401


def test_s901_ac6_session_ends_mid_use(made, clock) -> None:  # type: ignore[no-untyped-def]
    _, c = made
    _login(c, RIGHT)
    clock.now += timedelta(days=6, hours=23)
    assert c.get("/api/auth/me").status_code == 204
    clock.now += timedelta(days=7, minutes=1)
    assert c.get("/api/auth/me").status_code == 401


def test_s901_ac6_old_tag(factory, clock) -> None:  # type: ignore[no-untyped-def]
    _, c = _client(factory, clock)
    _login(c, RIGHT)
    other = make_settings(
        owner_passphrase_hash=passphrase.hash_passphrase("other", n=16)
    )
    app2 = create_app(other, clock, db_factory=factory)
    c2 = TestClient(app2, base_url="https://testserver")
    c2.cookies.set(COOKIE, c.cookies.get(COOKIE))
    assert c2.get("/api/auth/me").status_code == 401


@pytest.mark.parametrize(
    "over,expect",
    [
        ({"sample_mode": True}, 204),
        ({"sample_mode": False}, 401),
    ],
)
def test_s901_ac7_test_passphrase_needs_sample_mode(
    factory, clock, over, expect
) -> None:  # type: ignore[no-untyped-def]
    _, c = _client(factory, clock, test_owner_passphrase=TEST_PASS, **over)
    assert _login(c, TEST_PASS).status_code == expect
    if expect == 401:
        assert _failures(factory) == 1


def test_s901_ac7_test_passphrase_unset_or_wrong(factory, clock) -> None:  # type: ignore[no-untyped-def]
    _, c = _client(factory, clock, sample_mode=True)
    assert _login(c, TEST_PASS).status_code == 401
    _, c2 = _client(factory, clock, sample_mode=True, test_owner_passphrase=TEST_PASS)
    assert _login(c2, TEST_PASS + "x").status_code == 401


def test_s901_ac7_test_passphrase_refused_in_production(factory, clock) -> None:  # type: ignore[no-untyped-def]
    cfg = make_settings(
        owner_passphrase_hash=HASH, test_owner_passphrase=TEST_PASS, sample_mode=True
    )
    app = create_app(cfg, clock, db_factory=factory)
    object.__setattr__(
        cfg, "app_env", "production"
    )  # past the start-up check, to prove the route refuses too
    c = TestClient(app, base_url="https://testserver")
    assert _login(c, TEST_PASS).status_code == 401


def test_s901_ac10_no_secret_in_logs_rows_errors(factory, clock, caplog) -> None:  # type: ignore[no-untyped-def]
    cfg, c = _client(factory, clock, test_owner_passphrase=TEST_PASS, sample_mode=True)
    caplog.set_level(logging.DEBUG)
    texts: list[str] = []
    for body in (RIGHT, WRONG, TEST_PASS):
        r = _login(c, body)
        texts.append(r.text + str(r.headers))
    r = c.post("/api/auth/login", content=b"{" + WRONG.encode())
    texts.append(r.text)
    token = c.cookies.get(COOKIE)
    assert token
    c.get("/api/auth/me")
    c.post("/api/auth/logout")
    out = "\n".join(texts) + caplog.text
    with factory() as db:
        make_session(db, cfg, now=clock.now)
        rows = [
            str(vars_of(row))
            for model in (OwnerSession, LoginFailure)
            for row in db.scalars(select(model)).all()
        ]
    stored = "\n".join(rows)
    for secret in (RIGHT, WRONG, TEST_PASS, TEST_SECRET, HASH):
        assert secret not in caplog.text
        assert secret not in stored
    assert RIGHT not in out and WRONG not in out and TEST_SECRET not in out
    assert token not in caplog.text and token not in stored
    assert "1.1.1.1" not in stored and "1.1.1.1" not in caplog.text
    assert "set-cookie" not in caplog.text.lower()


def vars_of(row: object) -> dict[str, object]:
    return {k: v for k, v in vars(row).items() if not k.startswith("_")}


def test_s901_ac1_database_down_is_the_same_401(clock) -> None:  # type: ignore[no-untyped-def]
    def broken() -> Session:
        raise RuntimeError("database is down")

    _, c = _client(broken, clock)
    r = _login(c, RIGHT)
    assert r.status_code == 401
    assert r.json() == {"detail": "That did not work"}
    assert COOKIE not in r.headers.get("set-cookie", "")
