"""Time `GET /api/world` for S401-AC10 (p95 server time, by hand until S601's nightly job).

    WORLD_COOKIE='<cookie header value>' python -m scripts.time_world http://127.0.0.1:8000 --requests 100

The cookie comes from the environment only. It is sent, never printed, never logged, never put in an error.
The output is counts and milliseconds: no body, no amount, no header. Each time is the `total` of the response's
`Server-Timing` header when the server sends it, else the round trip seen here. Exit 1 if any request failed.
"""

from __future__ import annotations

import argparse
import http.client
import math
import os
import re
import sys
import time
import urllib.request

PATH = "/api/world"
_TOTAL = re.compile(r"(?:^|,)\s*total\s*;\s*dur=([0-9]+(?:\.[0-9]+)?)\s*(?:[;,]|$)")


def percentile(samples: list[float], p: float) -> float | None:
    """Nearest rank: the smallest sample with at least p percent of samples at or below it. No samples: None."""
    if not samples:
        return None
    ordered = sorted(samples)
    rank = max(1, math.ceil(p / 100 * len(ordered)))
    return ordered[rank - 1]


def parse_server_timing(header: str | None) -> float | None:
    if not header:
        return None
    found = _TOTAL.search(header)
    return float(found.group(1)) if found else None


def time_requests(
    url: str, cookie: str, count: int, timeout: float = 5.0
) -> tuple[list[float], int, int]:
    """Return (milliseconds of each good answer, failed requests, how many times came from Server-Timing).

    Nothing from the body is kept."""
    request = urllib.request.Request(url, headers={"Cookie": cookie})
    times: list[float] = []
    failed = 0
    from_server = 0
    for _ in range(count):
        start = time.perf_counter()
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                response.read()
                header = response.headers.get("Server-Timing")
                status = response.status
        except (
            OSError,
            http.client.HTTPException,
            ValueError,
        ):  # say nothing of the cause
            failed += 1
            continue
        elapsed = (time.perf_counter() - start) * 1000
        if status != 200:
            failed += 1
            continue
        measured = parse_server_timing(header)
        if measured is not None:
            from_server += 1
        times.append(measured if measured is not None else elapsed)
    return times, failed, from_server


def _ms(value: float | None) -> str:
    return "unknown" if value is None else f"{value:.0f}"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("base_url", help="for example http://127.0.0.1:8000")
    parser.add_argument("-n", "--requests", type=int, default=100)
    args = parser.parse_args(argv)
    cookie = os.environ.get("WORLD_COOKIE", "")
    if not cookie:
        print(
            "WORLD_COOKIE is not set (the cookie header value, from a signed-in session)",
            file=sys.stderr,
        )
        raise SystemExit(2)
    if args.requests < 1:
        print("--requests must be at least 1", file=sys.stderr)
        raise SystemExit(2)
    times, failed, from_server = time_requests(
        args.base_url.rstrip("/") + PATH, cookie, args.requests
    )
    print(f"requests: {args.requests}")
    print(f"failed: {failed}")
    if not times:
        kind = "no good answers"
    elif from_server == len(times):
        kind = "server-timing"
    elif from_server == 0:
        kind = "round trip"
    else:
        kind = "mixed (server-timing and round trip)"
    print(f"source: {kind} {from_server} of {len(times)}")
    print(f"p50_ms: {_ms(percentile(times, 50))}")
    print(f"p95_ms: {_ms(percentile(times, 95))}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
