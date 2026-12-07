"""S901-T2: pure login-limit rules. Criterion: S901-AC5."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.auth.login_rules import Failure, counts_as_failure, retry_after_seconds

T0 = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)
W = 15  # minutes


def fails(caller: str, n: int, start: datetime = T0, gap_s: int = 1) -> list[Failure]:
    return [
        Failure(at=start + timedelta(seconds=i * gap_s), caller_hash=caller)
        for i in range(n)
    ]


def retry(
    failures: list[Failure],
    now: datetime,
    caller: str = "a",
    per: int = 5,
    allc: int = 20,
) -> int | None:
    return retry_after_seconds(
        now=now,
        failures=failures,
        caller_hash=caller,
        per_caller=per,
        all_callers=allc,
        window_minutes=W,
    )


def test_s901_ac5_caller_limit() -> None:
    now = T0 + timedelta(minutes=1)
    assert retry(fails("a", 4), now) is None
    assert retry(fails("a", 5), now) is not None
    assert retry(fails("a", 5), now, caller="b") is None  # another caller is not locked


def test_s901_ac5_caller_retry_time_is_when_oldest_needed_leaves() -> None:
    # 5 failures at T0..T0+4s; the first leaves the window at T0+15m, which frees the caller.
    now = T0 + timedelta(minutes=10)
    assert retry(fails("a", 5), now) == 5 * 60
    assert retry(fails("a", 5), T0 + timedelta(minutes=15, seconds=1)) is None


def test_s901_ac5_global_never_resets() -> None:
    # 20 failures from 20 callers: the right passphrase from a clean caller is still refused.
    many = [
        Failure(at=T0 + timedelta(seconds=i), caller_hash=f"c{i}") for i in range(20)
    ]
    assert retry(many, T0 + timedelta(minutes=1), caller="clean") is not None
    # the pure rule has no success input at all, so nothing can reset it
    assert retry(many, T0 + timedelta(minutes=14)) is not None
    assert (
        retry(many, T0 + timedelta(minutes=16)) is None
    )  # only the window passing ends it


def test_s901_ac5_window_edges_and_retry_is_whole_seconds_at_least_one() -> None:
    f = fails("a", 5, gap_s=0)
    assert retry(f, T0 + timedelta(minutes=14, seconds=59)) == 1
    assert (
        retry(f, T0 + timedelta(minutes=15)) is None
    )  # exactly at the edge: out of the window


def test_s901_ac5_longer_of_two_locks_wins() -> None:
    mine = fails("a", 5, start=T0, gap_s=0)
    others = [
        Failure(at=T0 + timedelta(minutes=5), caller_hash=f"o{i}") for i in range(15)
    ]
    now = T0 + timedelta(minutes=6)
    # caller lock ends at T0+15m (9 min); global lock (20 in window) ends when the oldest leaves: also T0+15m
    assert retry(mine + others, now) == 9 * 60
    only_others = others + fails("z", 5, start=T0 + timedelta(minutes=5), gap_s=0)
    assert retry(only_others, now, caller="clean") == 14 * 60


def test_s901_ac5_429_not_counted() -> None:
    assert counts_as_failure("wrong") is True
    assert counts_as_failure("malformed") is True
    assert counts_as_failure("locked") is False
    assert counts_as_failure("success") is False


def test_s901_ac5_no_failures_no_lock() -> None:
    assert retry([], T0) is None
