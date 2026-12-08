#!/usr/bin/env python3
"""Read-only helper for the live smoke test (S001-AC9, AC10, AC19). Standard library only.

Two commands, both used by .github/workflows/smoke.yml:

  wait   Ask the live address for GET /version every 10 s until it names the merge commit, or the window ends.
         The window is 5 minutes after the push (`--since`), or after now when there is no push time (manual and
         daily runs). Writes what it last saw to a state file. Exit 0 when the commit matches, 1 when it does not.
  cause  After a red run, read the state file and the Playwright JSON report and print the one cause (AC19).
         Prints nothing and exits 0 when nothing failed.

The pure parts are `classify`, `name_cause` and `failed_tests`; the network part is `fetch_version`. The only request
this file builds is a GET with no body, no cookie and no login. A contract test (test_smoke_read_only.py) keeps it so.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from pathlib import Path

WINDOW_SECONDS = 300  # "5 minutes after the push" (AC19)
INTERVAL_SECONDS = 10
REQUEST_TIMEOUT_SECONDS = 10

# Playwright test titles that decide the cause. They start with the criterion they prove (smoke.spec.ts).
LOGIN_TEST = "S001-AC18 login screen over https at 390x844"
VERSION_TEST = "S001-AC9"
NOT_RUN = "the page checks did not run"

Observation = tuple[
    bool, str | None
]  # (the address answered at all, the commit it named, if any)


def fetch_version(base: str) -> Observation:
    """GET {base}/version once. Any HTTP reply counts as an answer; only a failed connection is silence."""
    request = urllib.request.Request(
        base.rstrip("/") + "/version",
        method="GET",
        headers={"Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as reply:
            raw = reply.read(4096)
    except urllib.error.HTTPError:
        return (
            True,
            None,
        )  # an answer, but not a version: the deploy has not finished, or it failed
    except (urllib.error.URLError, OSError, ValueError):
        return False, None
    try:
        body = json.loads(raw)
    except ValueError:
        return True, None
    commit = body.get("commit") if isinstance(body, dict) else None
    return True, commit if isinstance(commit, str) else None


def deadline(since: str | None, now: datetime) -> datetime:
    """The end of the window: five minutes after `since` (an ISO time with an offset), else after `now`."""
    start = now
    if since:
        try:
            parsed = datetime.fromisoformat(since)
        except ValueError:
            parsed = None
        if parsed is not None:
            start = parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    return start.astimezone(timezone.utc) + timedelta(seconds=WINDOW_SECONDS)


def wait_for_commit(
    fetch: Callable[[], Observation],
    expected: str,
    seconds_left: float,
    clock: Callable[[], float],
    sleep: Callable[[float], None],
    interval: float = INTERVAL_SECONDS,
) -> dict:
    """Ask until the commit matches or the window ends. Always asks at least once. Returns what was seen last."""
    end = clock() + seconds_left
    while True:
        answered, commit = fetch()
        state = {"answered": answered, "commit": commit, "expected": expected}
        if answered and commit == expected:
            return state
        if clock() >= end:
            return state
        sleep(interval)


def classify(
    answered: bool, commit: str | None, expected: str, failed: list[str] | None
) -> str | None:
    """One cause, never two. Order: silent, version, login, other. None when nothing is wrong.

    `failed` holds the titles of the failed page checks, or None when they never ran.
    """
    if not answered:
        return "silent"
    if commit != expected:  # includes "unknown" and an answer with no commit
        return "version"
    if failed is None:
        return "other"
    if any(title.startswith(VERSION_TEST) for title in failed):
        return "version"
    if any(title.startswith(LOGIN_TEST) for title in failed):
        return "login"
    return "other" if failed else None


def name_cause(kind: str, expected: str, failed: list[str] | None) -> str:
    """The one line the run summary shows, exactly the four wordings of S001-AC19."""
    if kind == "silent":
        return "no answer in 5 minutes"
    if kind == "version":
        return f"/version lacks commit {expected} (deploy failed or not finished)"
    if kind == "login":
        return "login screen missing"
    return f"another page check failed: {failed[0] if failed else NOT_RUN}"


def failed_tests(report: dict) -> list[str]:
    """Titles of the failed tests in a Playwright JSON report. A report with only errors means nothing ran."""
    found: list[str] = []

    def walk(suite: dict) -> None:
        for spec in suite.get("specs", []):
            if not spec.get("ok", True):
                found.append(str(spec.get("title", "")))
        for inner in suite.get("suites", []):
            walk(inner)

    for top in report.get("suites", []):
        walk(top)
    if not found and report.get("errors"):
        return [NOT_RUN]
    return found


def _read_json(path: str) -> dict | None:
    try:
        value = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return value if isinstance(value, dict) else None


def cause_line(state_path: str, results_path: str, expected: str) -> str | None:
    """The cause of a red run from the two files the run left behind, or None when it was green."""
    state = _read_json(state_path) or {
        "answered": True,
        "commit": expected,
    }  # no state file: the wait step never ran
    report = _read_json(results_path)
    failed = failed_tests(report) if report is not None else None
    kind = classify(bool(state.get("answered")), state.get("commit"), expected, failed)
    return name_cause(kind, expected, failed) if kind else None


def _wait(args: argparse.Namespace) -> int:
    now = datetime.now(timezone.utc)
    seconds_left = (deadline(args.since, now) - now).total_seconds()
    print(
        f"waiting for {args.base}/version to name {args.expected} (up to {max(seconds_left, 0):.0f} s)",
        flush=True,
    )
    state = wait_for_commit(
        lambda: fetch_version(args.base),
        args.expected,
        seconds_left,
        time.monotonic,
        time.sleep,
    )
    Path(args.state).write_text(json.dumps(state), encoding="utf-8")
    print(f"last seen: {state}", flush=True)
    return 0 if state["answered"] and state["commit"] == args.expected else 1


def _cause(args: argparse.Namespace) -> int:
    line = cause_line(args.state, args.results, args.expected)
    if line:
        print(line)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    sub = parser.add_subparsers(dest="command", required=True)
    wait = sub.add_parser("wait", help="poll GET /version until it names the commit")
    wait.add_argument(
        "--base",
        required=True,
        help="the live address, for example https://example.up.railway.app",
    )
    wait.add_argument(
        "--expected", required=True, help="the first 7 characters of the merge commit"
    )
    wait.add_argument(
        "--since", default="", help="the push time (ISO); empty means now"
    )
    wait.add_argument("--state", default="smoke-state.json")
    wait.set_defaults(run=_wait)
    cause = sub.add_parser("cause", help="print the one cause of a red run")
    cause.add_argument("--expected", required=True)
    cause.add_argument("--state", default="smoke-state.json")
    cause.add_argument("--results", default="frontend/smoke-results.json")
    cause.set_defaults(run=_cause)
    args = parser.parse_args(argv)
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
