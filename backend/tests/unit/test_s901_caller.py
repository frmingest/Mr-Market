"""S901-T2: caller address from the forwarded header. Criterion: S901-AC5."""

from __future__ import annotations

from app.auth.caller import caller_key, hash_caller

PEER = "10.0.0.9"


def test_s901_ac5_hops_counted_from_the_right() -> None:
    # Railway's edge appends the real client last; left entries are forgeable.
    assert caller_key("6.6.6.6, 203.0.113.7", PEER, hops=1) == "203.0.113.7"
    assert caller_key("203.0.113.7, 198.51.100.2", PEER, hops=2) == "203.0.113.7"
    assert caller_key("203.0.113.7", PEER, hops=1) == "203.0.113.7"


def test_s901_ac5_caller_fallback_missing_or_short_uses_peer() -> None:
    assert caller_key(None, PEER, hops=1) == PEER
    assert caller_key("", PEER, hops=1) == PEER
    assert caller_key("203.0.113.7", PEER, hops=2) == PEER
    assert caller_key("203.0.113.7", PEER, hops=0) == PEER
    assert caller_key("not-an-ip", PEER, hops=1) == PEER
    assert caller_key(None, None, hops=1) == "unknown"


def test_s901_ac5_caller_fallback_ipv6_by_64() -> None:
    a = caller_key("2001:db8:1:2:aaaa:bbbb:cccc:dddd", PEER, hops=1)
    b = caller_key("2001:db8:1:2:1:2:3:4", PEER, hops=1)
    c = caller_key("2001:db8:1:3::1", PEER, hops=1)
    assert a == b == "2001:db8:1:2::/64"
    assert c != a


def test_s901_ac5_ipv4_mapped_ipv6_reads_as_ipv4() -> None:
    assert caller_key("::ffff:203.0.113.7", PEER, hops=1) == "203.0.113.7"


def test_s901_ac5_hash_is_keyed_and_hides_the_address() -> None:
    h = hash_caller("ab" * 18, "203.0.113.7")
    assert len(h) == 64 and "203" not in h
    assert h == hash_caller("ab" * 18, "203.0.113.7")
    assert h != hash_caller("cd" * 18, "203.0.113.7")
