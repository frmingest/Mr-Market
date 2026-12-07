"""Pure session rules (S901-AC6). Numbers and times in, a verdict out; no database, no clock.

The cap counts from sign-in and is never extended. Idle counts from last use. A session at exactly its limit
has ended (the spec only fixes the points either side: 29d 23h 59m passes, 30d 1m fails).
"""

from __future__ import annotations

import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from typing import Literal

SessionVerdict = Literal["ok", "expired", "idle", "old_tag"]
TOUCH_EVERY = timedelta(minutes=1)


def as_utc(moment: datetime) -> datetime:
    """SQLite hands back naive times; they were written as UTC."""
    return (
        moment.replace(tzinfo=timezone.utc)
        if moment.tzinfo is None
        else moment.astimezone(timezone.utc)
    )


def check_session(
    *,
    now: datetime,
    created_at: datetime,
    last_used_at: datetime,
    row_tag: str,
    current_tag: str,
    max_age_hours: int,
    idle_hours: int,
) -> SessionVerdict:
    if not hmac.compare_digest(row_tag.encode(), current_tag.encode()):
        return "old_tag"
    now, created, used = as_utc(now), as_utc(created_at), as_utc(last_used_at)
    age = now - created
    if age < timedelta(0) or age >= timedelta(hours=max_age_hours):
        return "expired"
    if now - used >= timedelta(hours=idle_hours):
        return "idle"
    return "ok"


def needs_touch(now: datetime, last_used_at: datetime) -> bool:
    """last_used_at is written at most once a minute."""
    return as_utc(now) - as_utc(last_used_at) >= TOUCH_EVERY


def _hmac_hex(secret: str, message: str) -> str:
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()


def make_token_hash(secret: str, token: str) -> str:
    return _hmac_hex(secret, "token:" + token)


def make_passphrase_tag(secret: str, passphrase_hash: str) -> str:
    return _hmac_hex(secret, "tag:" + passphrase_hash)[:16]
