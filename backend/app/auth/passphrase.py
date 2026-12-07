"""Passphrase hash: stdlib scrypt, stored as ``scrypt$n$r$p$salt_hex$hash_hex`` (S901 plan decision 5).

Pure functions. Verification always hashes and compares in constant time. Anything that does not parse
simply fails to verify; nothing here raises on bad stored input.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
from dataclasses import dataclass

MAXMEM = 160 * 1024 * 1024
SALT_BYTES = 16
HASH_BYTES = 32
PRODUCTION_N = 2**17
PRODUCTION_R = 8
PRODUCTION_P_MAX = 4
MIN_PASSPHRASE_CHARS = 16


@dataclass(frozen=True)
class ParsedHash:
    n: int
    r: int
    p: int
    salt: bytes
    digest: bytes


def _scrypt(passphrase: str, salt: bytes, n: int, r: int, p: int, dklen: int) -> bytes:
    return hashlib.scrypt(
        passphrase.encode("utf-8"), salt=salt, n=n, r=r, p=p, maxmem=MAXMEM, dklen=dklen
    )


def hash_passphrase(
    passphrase: str, *, n: int = PRODUCTION_N, r: int = PRODUCTION_R, p: int = 1
) -> str:
    salt = secrets.token_bytes(SALT_BYTES)
    digest = _scrypt(passphrase, salt, n, r, p, HASH_BYTES)
    return f"scrypt${n}${r}${p}${salt.hex()}${digest.hex()}"


def parse_hash(stored: str | None) -> ParsedHash | None:
    if not stored:
        return None
    parts = stored.split("$")
    if len(parts) != 6 or parts[0] != "scrypt":
        return None
    try:
        n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
        salt, digest = bytes.fromhex(parts[4]), bytes.fromhex(parts[5])
    except ValueError:
        return None
    if n < 2 or n & (n - 1) or r < 1 or p < 1 or not salt or not digest:
        return None
    return ParsedHash(n, r, p, salt, digest)


def meets_production_floor(parsed: ParsedHash | None) -> bool:
    if parsed is None:
        return False
    return (
        parsed.n >= PRODUCTION_N
        and parsed.r == PRODUCTION_R
        and 1 <= parsed.p <= PRODUCTION_P_MAX
        and len(parsed.salt) >= SALT_BYTES
    )


def can_verify(parsed: ParsedHash | None) -> bool:
    """True when one real scrypt call with these parameters runs here (result discarded)."""
    if parsed is None:
        return False
    try:
        _scrypt(
            "startup-check",
            parsed.salt,
            parsed.n,
            parsed.r,
            parsed.p,
            len(parsed.digest),
        )
    except (ValueError, MemoryError):
        return False
    return True


def verify_passphrase(passphrase: str, stored: str | None) -> bool:
    """True only when the passphrase matches. Empty input still costs a full hash when the stored value parses."""
    parsed = parse_hash(stored)
    if parsed is None:
        return False
    try:
        candidate = _scrypt(
            passphrase, parsed.salt, parsed.n, parsed.r, parsed.p, len(parsed.digest)
        )
    except (ValueError, MemoryError):
        return False
    return hmac.compare_digest(candidate, parsed.digest)
