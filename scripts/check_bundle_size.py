#!/usr/bin/env python3
"""The script budget (S301-AC6, constitution rule 5): all of dist/assets/*.js, gzipped together, at most 500 KB.

Standard library only. Usage: check_bundle_size.py DIST [--limit-kb 500] [--summary FILE]
Fails (exit 1) when over the limit, or when no script is found (a missing build must never read as "within budget").
"""

from __future__ import annotations

import argparse
import gzip
import sys
from pathlib import Path

LIMIT_KB = 500.0


def gzip_kb(dist: Path) -> tuple[float, int]:
    """(kB of all scripts gzipped as one stream, number of script files)."""
    files = sorted((dist / "assets").glob("*.js"))
    data = b"".join(f.read_bytes() for f in files)
    return len(gzip.compress(data, 9)) / 1024, len(files)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("dist", type=Path)
    ap.add_argument("--limit-kb", type=float, default=LIMIT_KB)
    ap.add_argument("--summary", type=Path)
    args = ap.parse_args()
    kb, count = gzip_kb(args.dist)
    if count == 0:
        print(f"::error::no script found in {args.dist}/assets/*.js: build first")
        return 1
    line = f"JavaScript gzip: {kb:.1f} kB (budget {args.limit_kb:g} kB)"
    print(line)
    if args.summary:
        with args.summary.open("a", encoding="utf-8") as f:
            f.write(line + "\n")
    if kb > args.limit_kb:
        print(f"::error::JavaScript is {kb:.1f} kB gzip, over the {args.limit_kb:g} kB budget")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
