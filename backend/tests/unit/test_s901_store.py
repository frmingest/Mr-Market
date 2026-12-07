"""S901-T2: session and failure store on SQLite with a fake clock. Criteria: S901-AC5, S901-AC6."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.auth import store
from app.config.auth_settings import AuthSettings
from app.models import Base
from app.models.owner_auth import LoginFailure, OwnerSession
from tests.auth_helpers import make_session, make_settings

T0 = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)


@pytest.fixture()
def db() -> Iterator[Session]:
    engine = create_engine("sqlite://", poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as s:
        yield s


@pytest.fixture()
def cfg() -> AuthSettings:
    return make_settings()


def test_s901_ac6_session_roundtrip_stores_only_a_hash(
    db: Session, cfg: AuthSettings
) -> None:
    token = make_session(db, cfg, now=T0)
    row = db.scalars(select(OwnerSession)).one()
    assert token not in (row.token_hash, row.passphrase_tag)
    assert (
        store.find_valid_session(db, cfg, token, now=T0 + timedelta(hours=1))
        is not None
    )
    assert store.find_valid_session(db, cfg, "other", now=T0) is None
    assert store.find_valid_session(db, cfg, "", now=T0) is None


def test_s901_ac6_cap_idle_edges(db: Session, cfg: AuthSettings) -> None:
    def valid(at: timedelta, used: timedelta = timedelta(0)) -> bool:
        # a fresh session each time: a passing check refreshes last_used_at
        token = make_session(db, cfg, now=T0, last_used_at=T0 + used)
        return store.find_valid_session(db, cfg, token, now=T0 + at) is not None

    assert valid(timedelta(days=6, hours=23)) is True
    assert valid(timedelta(days=7, minutes=1)) is False
    used = timedelta(days=29)
    assert valid(timedelta(days=29, hours=23, minutes=59), used) is True
    assert valid(timedelta(days=30, minutes=1), used) is False


def test_s901_ac6_last_used_written_at_most_once_a_minute(
    db: Session, cfg: AuthSettings
) -> None:
    token = make_session(db, cfg, now=T0)
    store.find_valid_session(db, cfg, token, now=T0 + timedelta(seconds=30))
    assert _only(db).last_used_at.replace(tzinfo=timezone.utc) == T0
    store.find_valid_session(db, cfg, token, now=T0 + timedelta(seconds=61))
    assert _only(db).last_used_at.replace(tzinfo=timezone.utc) == T0 + timedelta(
        seconds=61
    )


def test_s901_ac6_signout_deletes_row(db: Session, cfg: AuthSettings) -> None:
    token = make_session(db, cfg, now=T0)
    assert store.delete_session(db, cfg, token) is True
    assert db.scalar(select(func.count()).select_from(OwnerSession)) == 0
    assert store.find_valid_session(db, cfg, token, now=T0) is None
    assert store.delete_session(db, cfg, token) is False


def test_s901_ac6_old_tag(db: Session, cfg: AuthSettings) -> None:
    token = make_session(db, cfg, now=T0)
    changed = make_settings(owner_passphrase_hash="scrypt$16$8$1$aa$bb")
    assert store.find_valid_session(db, changed, token, now=T0) is None
    assert store.find_valid_session(db, cfg, token, now=T0) is not None


def test_s901_ac5_failures_count_per_caller_and_window(
    db: Session, cfg: AuthSettings
) -> None:
    for i in range(5):
        store.record_failure(db, cfg, "203.0.113.7", now=T0 + timedelta(seconds=i))
    assert (
        store.retry_after(db, cfg, "203.0.113.7", now=T0 + timedelta(minutes=1))
        is not None
    )
    assert (
        store.retry_after(db, cfg, "198.51.100.1", now=T0 + timedelta(minutes=1))
        is None
    )
    assert (
        store.retry_after(db, cfg, "203.0.113.7", now=T0 + timedelta(minutes=16))
        is None
    )


def test_s901_ac5_failure_rows_hold_a_hash_not_the_address(
    db: Session, cfg: AuthSettings
) -> None:
    store.record_failure(db, cfg, "203.0.113.7", now=T0)
    row = db.scalars(select(LoginFailure)).one()
    assert "203.0.113.7" not in row.caller_hash and len(row.caller_hash) == 64


def test_s901_ac5_failures_with_another_tag_do_not_count(
    db: Session, cfg: AuthSettings
) -> None:
    for i in range(5):
        store.record_failure(db, cfg, "203.0.113.7", now=T0 + timedelta(seconds=i))
    changed = make_settings(owner_passphrase_hash="scrypt$16$8$1$aa$bb")
    assert (
        store.retry_after(db, changed, "203.0.113.7", now=T0 + timedelta(minutes=1))
        is None
    )


def test_s901_ac5_global_limit_and_prune_after_24h(
    db: Session, cfg: AuthSettings
) -> None:
    for i in range(20):
        store.record_failure(db, cfg, f"10.0.0.{i}", now=T0 + timedelta(seconds=i))
    assert (
        store.retry_after(db, cfg, "192.0.2.1", now=T0 + timedelta(minutes=1))
        is not None
    )
    store.record_failure(
        db, cfg, "192.0.2.2", now=T0 + timedelta(hours=25)
    )  # prunes on write
    assert db.scalar(select(func.count()).select_from(LoginFailure)) == 1


def _only(db: Session) -> OwnerSession:
    db.expire_all()
    return db.scalars(select(OwnerSession)).one()
