#!/usr/bin/env python3
"""No throw-away files committed (S601-AC9). Standard library only. Reads `git ls-files` itself."""

from __future__ import annotations

import re
import subprocess
import sys

PATTERN = re.compile(r"\.tmp\.|\.timestamp-[0-9]+-[0-9a-f]+\.mjs$|(^|/)(playtest-out|postcards|test-results)/")


def find_throwaway(paths: list[str]) -> list[str]:
    return [p for p in paths if PATTERN.search(p)]


def main() -> int:
    out = subprocess.run(["git", "ls-files"], capture_output=True, text=True, check=True).stdout.splitlines()
    bad = find_throwaway(out)
    if bad:
        print("::error::Throw-away files are committed:")
        print("\n".join(bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
