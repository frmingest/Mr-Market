"""Who is calling (S901 plan decision 8). Pure.

The address is the `X-Forwarded-For` entry `hops` from the right: Railway's edge appends the real client last,
and entries to the left are forgeable. Missing, short or unreadable: the peer, one shared bucket, which fails
closed. IPv6 is grouped by /64; an IPv4-mapped IPv6 address reads as IPv4.
"""

from __future__ import annotations

import hashlib
import hmac
import ipaddress


def _normalise(raw: str) -> str | None:
    try:
        ip = ipaddress.ip_address(raw.strip())
    except ValueError:
        return None
    if isinstance(ip, ipaddress.IPv6Address):
        if ip.ipv4_mapped is not None:
            return str(ip.ipv4_mapped)
        return str(ipaddress.ip_network(f"{ip}/64", strict=False))
    return str(ip)


def caller_key(forwarded_for: str | None, peer: str | None, *, hops: int) -> str:
    fallback = (_normalise(peer) if peer else None) or "unknown"
    if not forwarded_for or hops < 1:
        return fallback
    entries = [e for e in (part.strip() for part in forwarded_for.split(",")) if e]
    if len(entries) < hops:
        return fallback
    return _normalise(entries[-hops]) or fallback


def hash_caller(secret: str, caller: str) -> str:
    return hmac.new(
        secret.encode(), ("caller:" + caller).encode(), hashlib.sha256
    ).hexdigest()
