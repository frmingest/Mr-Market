"""Sessions made in code for API tests (S901-T2; S401 reuses this). No login call, no passphrase, no hashing cost.

cfg = make_settings()
token = make_session(db, cfg, now=clock_now)
client.cookies.set("__Host-mm_session", token)
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy.orm import Session

from app.auth import store
from app.config.auth_settings import AuthSettings

TEST_SECRET = "ab" * 18  # 36 characters, low entropy on purpose: plainly not a real key
TEST_HASH = (
    "scrypt$16$8$1$" + "00" * 16 + "$" + "11" * 32
)  # parses; no passphrase matches it


def make_settings(**over: object) -> AuthSettings:
    base: dict[str, object] = {
        "app_env": "test",
        "session_secret": TEST_SECRET,
        "owner_passphrase_hash": TEST_HASH,
    }
    base.update(over)
    return AuthSettings(_env_file=None, **base)  # type: ignore[arg-type]


def make_session(
    db: Session,
    cfg: AuthSettings,
    *,
    now: datetime,
    created_at: datetime | None = None,
    last_used_at: datetime | None = None,
) -> str:
    """Return a session token; the row is stored as the real login would store it."""
    return store.create_session(
        db, cfg, now=now, created_at=created_at, last_used_at=last_used_at
    )
