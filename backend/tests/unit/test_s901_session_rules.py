"""S901-T2: pure session rules. Criterion: S901-AC6."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.auth.session_rules import (
    SessionVerdict,
    check_session,
    make_passphrase_tag,
    make_token_hash,
    needs_touch,
)

T0 = datetime(2026, 12, 1, 12, 0, tzinfo=timezone.utc)
CAP, IDLE = 720, 168  # hours: 30 days, 7 days
TAG = "0123456789abcdef"


def verdict(
    now: datetime, created: datetime, used: datetime, tag: str = TAG
) -> SessionVerdict:
    return check_session(
        now=now,
        created_at=created,
        last_used_at=used,
        row_tag=tag,
        current_tag=TAG,
        max_age_hours=CAP,
        idle_hours=IDLE,
    )


def test_s901_ac6_cap_edges() -> None:
    inside = T0 + timedelta(days=29, hours=23, minutes=59)
    outside = T0 + timedelta(days=30, minutes=1)
    # used a minute ago, so only the cap can end it
    assert verdict(inside, T0, inside - timedelta(minutes=1)) == "ok"
    assert verdict(outside, T0, outside - timedelta(minutes=1)) == "expired"


def test_s901_ac6_idle_edges() -> None:
    inside = T0 + timedelta(days=6, hours=23)
    outside = T0 + timedelta(days=7, minutes=1)
    assert verdict(inside, T0, T0) == "ok"
    assert verdict(outside, T0, T0) == "idle"


def test_s901_ac6_idle_counts_from_last_use_cap_never_extended() -> None:
    used = T0 + timedelta(days=20)
    now = used + timedelta(days=6, hours=23)  # 26d 23h after sign-in, 6d 23h idle
    assert verdict(now, T0, used) == "ok"
    late = T0 + timedelta(days=30, minutes=1)
    assert (
        verdict(late, T0, late - timedelta(minutes=5)) == "expired"
    )  # use never extends the cap


def test_s901_ac6_old_tag() -> None:
    assert verdict(T0, T0, T0, tag="ffffffffffffffff") == "old_tag"


def test_s901_ac6_clock_before_sign_in_is_not_valid() -> None:
    assert verdict(T0 - timedelta(minutes=1), T0, T0) == "expired"


def test_s901_ac6_naive_times_read_as_utc() -> None:
    naive = T0.replace(tzinfo=None)
    assert verdict(T0 + timedelta(hours=1), naive, naive) == "ok"


def test_s901_ac6_touch_at_most_once_a_minute() -> None:
    assert needs_touch(T0 + timedelta(seconds=59), T0) is False
    assert needs_touch(T0 + timedelta(seconds=60), T0) is True


def test_s901_ac6_tag_and_token_hash_shape() -> None:
    tag = make_passphrase_tag("ab" * 18, "scrypt$16$8$1$aa$bb")
    assert len(tag) == 16 and int(tag, 16) >= 0
    assert tag == make_passphrase_tag("ab" * 18, "scrypt$16$8$1$aa$bb")
    assert tag != make_passphrase_tag("ab" * 18, "scrypt$16$8$1$aa$cc")
    assert tag != make_passphrase_tag("cd" * 18, "scrypt$16$8$1$aa$bb")
    th = make_token_hash("ab" * 18, "tok")
    assert len(th) == 64 and th != "tok" and th == make_token_hash("ab" * 18, "tok")
