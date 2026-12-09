"""S901-T11: a new passphrase hash lets the owner back in. Criterion: S901-AC12.

Two app instances share one database, as a Railway redeploy does: the first runs on the old hash, the second on
a new one. TestClient on https://testserver, SQLite, a fake clock, a low-cost hash. Passphrases are made up.
"""

from __future__ import annotations

from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import passphrase
from app.main import create_app
from app.models import Base
from tests.auth_helpers import make_settings

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=timezone.utc)
OLD = "the forgotten old passphrase"
NEW = "a brand new passphrase here"
WRONG = "not the passphrase at all"
OLD_HASH = passphrase.hash_passphrase(OLD, n=16)
NEW_HASH = passphrase.hash_passphrase(NEW, n=16)


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


def _client(factory, pass_hash: str) -> TestClient:
    app = create_app(
        make_settings(owner_passphrase_hash=pass_hash), lambda: NOW, db_factory=factory
    )
    return TestClient(app, base_url="https://testserver", raise_server_exceptions=False)


def _login(c: TestClient, pw: str, ip: str = "1.1.1.1"):
    return c.post(
        "/api/auth/login", json={"passphrase": pw}, headers={"X-Forwarded-For": ip}
    )


@pytest.fixture()
def locked_out(factory) -> str:
    """On the old hash: sign in (an older session), then 20 failures from 20 callers lock everyone out."""
    with _client(factory, OLD_HASH) as old:
        assert _login(old, OLD).status_code == 204
        token = old.cookies.get("__Host-mm_session")
        assert token
        for i in range(20):
            assert _login(old, WRONG, ip=f"10.0.{i}.1").status_code == 401
        assert _login(old, OLD, ip="9.9.9.9").status_code == 429
    return token


def test_s901_ac12_new_passphrase_signs_in(factory, locked_out) -> None:
    with _client(factory, NEW_HASH) as new:
        r = _login(new, NEW)
        assert r.status_code == 204
        assert new.get("/api/auth/me").status_code == 204


def test_s901_ac12_old_passphrase_fails_like_a_wrong_one(factory, locked_out) -> None:
    with _client(factory, NEW_HASH) as new:
        old_try = _login(new, OLD)
        wrong_try = _login(new, WRONG)
    assert (old_try.status_code, old_try.json()) == (
        401,
        {"detail": "That did not work"},
    )
    assert (old_try.status_code, old_try.json()) == (
        wrong_try.status_code,
        wrong_try.json(),
    )
    assert "set-cookie" not in old_try.headers


def test_s901_ac12_older_session_gets_401(factory, locked_out) -> None:
    with _client(factory, NEW_HASH) as new:
        new.cookies.set("__Host-mm_session", locked_out)
        assert new.get("/api/auth/me").status_code == 401


def test_s901_ac12_old_hash_failures_no_longer_count(factory, locked_out) -> None:
    with _client(factory, NEW_HASH) as new:
        # The all-caller lock came from 20 failures under the old hash; none of them counts now.
        assert _login(new, NEW, ip="9.9.9.9").status_code == 204
    with _client(factory, NEW_HASH) as new:
        # This caller failed once under the old hash. If that counted, the fifth new failure would get 429.
        for _ in range(4):
            assert _login(new, WRONG, ip="10.0.0.1").status_code == 401
        assert _login(new, WRONG, ip="10.0.0.1").status_code == 401
        assert _login(new, NEW, ip="10.0.0.1").status_code == 429
