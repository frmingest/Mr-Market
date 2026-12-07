"""Database side of the owner login (S901-T2): sessions and failure counts. Rules live in the pure modules.

Writes commit. Only hashes are stored: the token and the caller address never reach a row.
"""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.auth import caller as caller_rules
from app.auth import login_rules, session_rules
from app.auth.session_rules import as_utc
from app.config.auth_settings import AuthSettings
from app.models.owner_auth import LoginFailure, OwnerSession

FAILURE_KEEP = timedelta(hours=24)


def _keys(cfg: AuthSettings) -> tuple[str, str]:
    """(secret, passphrase tag). Production start-up already refused a missing secret or hash."""
    if not cfg.session_secret or not cfg.owner_passphrase_hash:
        raise RuntimeError("SESSION_SECRET and OWNER_PASSPHRASE_HASH are needed")
    return cfg.session_secret, session_rules.make_passphrase_tag(
        cfg.session_secret, cfg.owner_passphrase_hash
    )


def create_session(
    db: Session,
    cfg: AuthSettings,
    *,
    now: datetime,
    created_at: datetime | None = None,
    last_used_at: datetime | None = None,
) -> str:
    secret, tag = _keys(cfg)
    token = secrets.token_urlsafe(32)
    db.add(
        OwnerSession(
            token_hash=session_rules.make_token_hash(secret, token),
            passphrase_tag=tag,
            created_at=created_at or now,
            last_used_at=last_used_at or now,
        )
    )
    db.commit()
    return token


def _row(db: Session, secret: str, token: str) -> OwnerSession | None:
    if not token:
        return None
    return db.scalars(
        select(OwnerSession).where(
            OwnerSession.token_hash == session_rules.make_token_hash(secret, token)
        )
    ).first()


def find_valid_session(
    db: Session, cfg: AuthSettings, token: str, *, now: datetime
) -> OwnerSession | None:
    secret, tag = _keys(cfg)
    row = _row(db, secret, token)
    if row is None:
        return None
    verdict = session_rules.check_session(
        now=now,
        created_at=row.created_at,
        last_used_at=row.last_used_at,
        row_tag=row.passphrase_tag,
        current_tag=tag,
        max_age_hours=cfg.session_max_age_hours,
        idle_hours=cfg.session_idle_hours,
    )
    if verdict != "ok":
        return None
    if session_rules.needs_touch(now, row.last_used_at):
        row.last_used_at = now
        db.commit()
    return row


def delete_session(db: Session, cfg: AuthSettings, token: str) -> bool:
    secret, _ = _keys(cfg)
    row = _row(db, secret, token)
    if row is None:
        return False
    db.delete(row)
    db.commit()
    return True


def record_failure(
    db: Session, cfg: AuthSettings, caller: str, *, now: datetime
) -> None:
    secret, tag = _keys(cfg)
    db.execute(
        delete(LoginFailure).where(LoginFailure.at <= as_utc(now) - FAILURE_KEEP)
    )
    db.add(
        LoginFailure(
            at=now,
            caller_hash=caller_rules.hash_caller(secret, caller),
            passphrase_tag=tag,
        )
    )
    db.commit()


def retry_after(
    db: Session, cfg: AuthSettings, caller: str, *, now: datetime
) -> int | None:
    secret, tag = _keys(cfg)
    since = as_utc(now) - timedelta(minutes=cfg.login_window_minutes)
    rows = db.scalars(
        select(LoginFailure).where(
            LoginFailure.passphrase_tag == tag, LoginFailure.at > since
        )
    ).all()
    return login_rules.retry_after_seconds(
        now=now,
        failures=[
            login_rules.Failure(at=r.at, caller_hash=r.caller_hash) for r in rows
        ],
        caller_hash=caller_rules.hash_caller(secret, caller),
        per_caller=cfg.login_limit_per_caller,
        all_callers=cfg.login_limit_all,
        window_minutes=cfg.login_window_minutes,
    )
