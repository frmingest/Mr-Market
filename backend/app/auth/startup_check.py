"""Production startup check (S901-AC4): refuse to start unprotected, naming the setting, never its value."""

from __future__ import annotations

import sys

from app.auth.passphrase import can_verify, meets_production_floor, parse_hash
from app.config.auth_settings import AuthSettings

MIN_SECRET_CHARS = 32
_PLACEHOLDER_WORDS = ("change", "example", "placeholder", "secret")


class AuthStartupError(RuntimeError):
    def __init__(self, names: list[str]) -> None:
        self.names = names
        super().__init__("Refusing to start: fix these settings: " + ", ".join(names))


def _bad_secret(value: str | None) -> bool:
    if not value or len(value) < MIN_SECRET_CHARS:
        return True
    lowered = value.lower()
    return any(w in lowered for w in _PLACEHOLDER_WORDS) or len(set(value)) == 1


def check_auth_settings(s: AuthSettings) -> list[str]:
    """Names of settings that make a production start unsafe. Empty outside production."""
    if not s.is_production:
        return []
    bad: list[str] = []
    if _bad_secret(s.session_secret):
        bad.append("SESSION_SECRET")
    parsed = parse_hash(s.owner_passphrase_hash)
    if not meets_production_floor(parsed) or not can_verify(parsed):
        bad.append("OWNER_PASSPHRASE_HASH")
    if s.test_owner_passphrase:
        bad.append("TEST_OWNER_PASSPHRASE")
    if s.sample_mode:
        bad.append("SAMPLE_MODE")
    return bad


def enforce_auth_settings(s: AuthSettings) -> None:
    bad = check_auth_settings(s)
    if bad:
        print(AuthStartupError(bad), file=sys.stderr)
        raise SystemExit(1)
