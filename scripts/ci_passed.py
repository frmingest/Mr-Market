#!/usr/bin/env python3
"""The "CI passed" verdict (S601-AC6). Standard library only.

Fails when a job it waits for failed, was cancelled or was skipped (only `pr-check` may skip, and only off pull
requests), or when a pre-merge job in ci.yml is missing from `needs`. Nightly jobs, the report job and this job are
not gates.

    python3 scripts/ci_passed.py --needs-file needs.json --event "$EVENT" [--workflow .github/workflows/ci.yml]
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

EXCLUDED = ("e2e-report", "ci-passed")  # plus every job whose id starts with "nightly"
MAY_SKIP = "pr-check"  # it runs on pull requests only


def job_ids(text: str) -> list[str]:
    """Job ids in ci.yml: the same split as test_ci_config.py (no YAML parser)."""
    body = text.split("\njobs:\n", 1)[1]
    parts = re.split(r"^  ([a-z0-9-]+):\s*$", body, flags=re.MULTILINE)
    return [parts[i] for i in range(1, len(parts), 2)]


def decide(needs: dict, event: str, ids: list[str]) -> list[str]:
    """Error lines; an empty list means pass."""
    errors = []
    for job in ids:
        if job in EXCLUDED or job.startswith("nightly"):
            continue
        if job not in needs:
            errors.append(f"{job} is a pre-merge job but 'CI passed' does not wait for it")
    for job, info in sorted(needs.items()):
        result = info.get("result") if isinstance(info, dict) else None
        if result == "success":
            continue
        if result == "skipped" and job == MAY_SKIP and event != "pull_request":
            continue
        errors.append(f"{job} ended '{result}'")
    return errors


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--needs-file", required=True)
    ap.add_argument("--event", required=True)
    ap.add_argument("--workflow", default=".github/workflows/ci.yml")
    args = ap.parse_args(argv)
    needs = json.loads(Path(args.needs_file).read_text(encoding="utf-8"))
    errors = decide(needs, args.event, job_ids(Path(args.workflow).read_text(encoding="utf-8")))
    for job, info in sorted(needs.items()):
        print(f"{job}: {info.get('result')}")
    for e in errors:
        print(f"::error::{e}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
