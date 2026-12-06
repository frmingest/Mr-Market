"""``python -m app.auth.make_hash``: prints an OWNER_PASSPHRASE_HASH. Reads the passphrase with getpass."""

from __future__ import annotations

import getpass
import sys
from collections.abc import Callable, Mapping

from app.auth.passphrase import (
    MIN_PASSPHRASE_CHARS,
    PRODUCTION_N,
    PRODUCTION_R,
    hash_passphrase,
)


class PassphraseRefused(ValueError):
    """The passphrase was refused; the message never contains it."""


def build_hash(
    passphrase: str,
    again: str,
    *,
    n: int = PRODUCTION_N,
    r: int = PRODUCTION_R,
    p: int = 1,
) -> str:
    if len(passphrase) < MIN_PASSPHRASE_CHARS:
        raise PassphraseRefused(f"Use at least {MIN_PASSPHRASE_CHARS} characters.")
    if passphrase != again:
        raise PassphraseRefused("The two entries differ.")
    return hash_passphrase(passphrase, n=n, r=r, p=p)


def main(
    prompt: Callable[[str], str] = getpass.getpass,
    cost: Mapping[str, int] | None = None,
) -> int:
    try:
        first = prompt("Passphrase: ")
        again = prompt("Again: ")
        print(build_hash(first, again, **(cost or {})))
    except PassphraseRefused as exc:
        print(str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
