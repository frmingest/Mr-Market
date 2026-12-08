"""Pure login-limit rules (S901-AC5). Failures in, seconds to wait out, or None.

A success never appears here, so nothing can reset the all-caller count: only the window passing ends a lock.
A refused (429) try is not a failure and is never recorded.
"""

from __future__ import annotations

import math
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta

from app.auth.session_rules import as_utc


@dataclass(frozen=True)
class Failure:
    at: datetime
    caller_hash: str


def counts_as_failure(outcome: str) -> bool:
    return outcome in ("wrong", "malformed")


def _wait(
    times: list[datetime], limit: int, now: datetime, window: timedelta
) -> int | None:
    """Seconds until fewer than `limit` of `times` remain in the window; None if not locked now."""
    if limit < 1 or len(times) < limit:
        return None
    times.sort()
    frees_at = times[len(times) - limit] + window
    return max(1, math.ceil((frees_at - now).total_seconds()))


def retry_after_seconds(
    *,
    now: datetime,
    failures: Iterable[Failure],
    caller_hash: str,
    per_caller: int,
    all_callers: int,
    window_minutes: int,
) -> int | None:
    now, window = as_utc(now), timedelta(minutes=window_minutes)
    live = [
        (as_utc(f.at), f.caller_hash) for f in failures if as_utc(f.at) > now - window
    ]
    waits = [
        _wait([t for t, _ in live], all_callers, now, window),
        _wait([t for t, c in live if c == caller_hash], per_caller, now, window),
    ]
    found = [w for w in waits if w is not None]
    return max(found) if found else None
