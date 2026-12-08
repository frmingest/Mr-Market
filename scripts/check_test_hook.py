#!/usr/bin/env python3
"""No test hook (window.__mm, ?mmFail) in the production bundle (S601-AC9). Standard library only.

    python3 scripts/check_test_hook.py frontend/dist
"""

from __future__ import annotations

import sys
from pathlib import Path

MARKERS = ("__mm", "mmFail")


def find_hooks(dist: str) -> list[str] | None:
    """Bundle files holding a marker; None when there is no bundle to read (that must fail too)."""
    files = sorted(Path(dist, "assets").glob("*.js"))
    if not files:
        return None
    return [str(f) for f in files if any(m in f.read_text(encoding="utf-8", errors="replace") for m in MARKERS)]


def main(argv: list[str]) -> int:
    dist = argv[0] if argv else "dist"
    hits = find_hooks(dist)
    if hits is None:
        print(f"::error::No bundle found in {dist}/assets/*.js, so the test-hook check proved nothing")
        return 1
    for h in hits:
        print(f"::error::The test hook (__mm or mmFail) is in the production bundle: {h}")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
