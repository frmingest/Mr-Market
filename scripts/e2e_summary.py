#!/usr/bin/env python3
"""The numbers in the run summary (S601-AC7, S601-AC13). Standard library only.

Reads the merged Playwright JSON report and writes draw calls per place, cold-load taps per task, the eight slowest
tests and, when given world timings, the p95. A section with nothing to show, or a report that is not from this run,
says "not measured": never 0.

    python3 scripts/e2e_summary.py frontend/merged.json --summary "$GITHUB_STEP_SUMMARY" [--max-age-hours 3]
        [--world-timings world-ms.json]
"""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

NOT_MEASURED = "not measured"
P95_MIN_SAMPLES = 100
P95_TARGET_MS = 300
DRAW = re.compile(
    r"^(?P<place>.+?): (?P<n>\d+) of (?P<budget>\d+)(?: \(headless count\))?$"
)


def parse_time(text: str) -> datetime | None:
    try:
        when = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        return None
    return when if when.tzinfo else when.replace(tzinfo=timezone.utc)


def is_this_run(report: dict, now: datetime, max_age_hours: float) -> bool:
    """A report counts only if it names a start time inside this run's window (the shards run just before)."""
    start = parse_time(str((report.get("stats") or {}).get("startTime", "")))
    return start is not None and timedelta(0) <= now - start <= timedelta(
        hours=max_age_hours
    )


def walk(node):
    if isinstance(node, dict):
        yield node
        for value in node.values():
            yield from walk(value)
    elif isinstance(node, list):
        for item in node:
            yield from walk(item)


def annotations(report: dict, kind: str) -> list[str]:
    found = {
        a["description"]
        for o in walk(report)
        if "annotations" in o
        for a in o["annotations"] or []
        if isinstance(a, dict)
        and a.get("type") == kind
        and isinstance(a.get("description"), str)
    }
    return sorted(found)


def slowest(report: dict, count: int = 8) -> list[tuple[int, str, str]]:
    rows = []
    for o in walk(report):
        if "tests" in o and "title" in o and isinstance(o["tests"], list):
            for t in o["tests"]:
                results = t.get("results") or []
                ms = results[-1].get("duration") if results else None
                if isinstance(ms, bool) or not isinstance(ms, (int, float)) or ms < 0:
                    continue  # no measured duration: left out, never shown as 0 s
                rows.append((ms, str(t.get("projectName", "")), str(o["title"])))
    rows.sort(key=lambda r: -r[0])
    return [(int(ms // 1000), project, title) for ms, project, title in rows[:count]]


def p95(samples: list[float]) -> float | None:
    """Nearest rank: the value at rank ceil(0.95 n) of the sorted list. None under 100 samples."""
    if len(samples) < P95_MIN_SAMPLES:
        return None
    ordered = sorted(samples)
    return ordered[math.ceil(0.95 * len(ordered)) - 1]


def render(
    report: dict | None,
    now: str | datetime,
    max_age_hours: float,
    world_ms: list[float] | None = None,
) -> str:
    when = now if isinstance(now, datetime) else parse_time(now)
    current = (
        report
        if report is not None
        and when is not None
        and is_this_run(report, when, max_age_hours)
        else None
    )
    draws, tris, taps, rows = [], [], [], []
    if current is not None:
        for d in annotations(current, "draw-calls"):
            m = DRAW.match(d)
            if m:
                draws.append(f"| {m['place']} | {m['n']} | {m['budget']} |")
        for d in annotations(current, "triangles"):
            m = DRAW.match(d)
            if m:
                tris.append(f"| {m['place']} | {m['n']} | {m['budget']} |")
        taps = [f"- {t}" for t in annotations(current, "taps")]
        rows = [f"- {s} s [{p}] {t}" for s, p, t in slowest(current)]
    out = [
        "### Draw calls per place (headless count; the budget is in perf/budgets.json)"
    ]
    out += (
        ["| Place | Draw calls | Budget |", "|---|---|---|", *draws]
        if draws
        else [NOT_MEASURED]
    )
    out += ["", "### Triangles per place (headless count; the budget is in perf/budgets.json)"]
    out += (
        ["| Place | Triangles | Budget |", "|---|---|---|", *tris]
        if tris
        else [NOT_MEASURED]
    )
    out += ["", "### Taps from a cold load", *(taps or [NOT_MEASURED])]
    out += ["", "### Slowest tests", *(rows or [NOT_MEASURED])]
    if world_ms is not None:
        value = p95(world_ms)
        out += ["", "### World p95 (nightly, report only)"]
        out.append(
            NOT_MEASURED + f" ({len(world_ms)} samples; needs {P95_MIN_SAMPLES})"
            if value is None
            else f"p95 {value:g} ms against {P95_TARGET_MS} ms (report only), {len(world_ms)} samples"
        )
    return "\n".join(out) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("report", help="merged Playwright JSON report")
    ap.add_argument(
        "--summary", help="file to append to (GITHUB_STEP_SUMMARY); stdout if omitted"
    )
    ap.add_argument("--max-age-hours", type=float, default=3.0)
    ap.add_argument("--now", help="ISO time for tests; default is the clock")
    ap.add_argument(
        "--world-timings",
        help="JSON list of world-request durations in ms (the nightly leg)",
    )
    args = ap.parse_args(argv)
    try:
        report = json.loads(Path(args.report).read_text())
        report = report if isinstance(report, dict) else None
    except (OSError, ValueError):
        report = None
    world = None
    if args.world_timings:
        try:
            data = json.loads(Path(args.world_timings).read_text())
            world = [float(x) for x in data] if isinstance(data, list) else []
        except (OSError, ValueError, TypeError):
            world = []
    text = render(
        report, args.now or datetime.now(timezone.utc), args.max_age_hours, world
    )
    if args.summary:
        with open(args.summary, "a") as f:
            f.write(text)
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
