#!/usr/bin/env python3
"""Look, then apply: make GitHub's labels, milestones and open issues match the repo (S002-AC5).

Without --apply it prints every planned change, one line each, and only reads. With --apply it makes exactly
those changes through `gh api`: labels, then milestones, then issues. It never deletes, closes or renames.

    python3 scripts/board.py [--apply] [--repo OWNER/NAME] [--root DIR]

Exit 0 when done (notes such as "extra label" never fail), 1 when GitHub refuses a request (the run stops
there), 2 when the label list or the roadmap is broken (nothing is changed).
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import urllib.parse
from collections.abc import Callable
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent)]
from board_rules import (
    Change,
    Plan,
    Problem,
    load_labels,
    parse_sprints,
    plan_issues,
    plan_labels,
    plan_milestones,
    sprint_number,
)

REPO = "frmingest/Mr-Market"
LABELS = ".github/labels.json"
ROADMAP = "docs/handbook/07-process/roadmap.md"
ORDER = ("label.create", "label.update", "milestone.create", "milestone.update", "issue.labels", "issue.milestone")

# call(method, path, payload) returns the parsed JSON answer or raises Refused.
Call = Callable[[str, str, dict | None], object]


class Refused(Exception):
    """GitHub (or gh) said no."""


def gh_call(method: str, path: str, payload: dict | None = None) -> object:
    cmd = ["gh", "api", "-X", method, path, "-H", "Accept: application/vnd.github+json"]
    if payload is not None:
        cmd += ["--input", "-"]
    done = subprocess.run(cmd, input=json.dumps(payload) if payload is not None else None,
                          capture_output=True, text=True, check=False)
    if done.returncode != 0:
        lines = (done.stderr or done.stdout).strip().splitlines()
        raise Refused(lines[-1] if lines else f"gh exited {done.returncode}")
    return json.loads(done.stdout or "null")


def get_all(call: Call, path: str) -> list[dict]:
    """Every page: per_page=100&page=N until a short page."""
    items: list[dict] = []
    sep = "&" if "?" in path else "?"
    page = 1
    while True:
        batch = call("GET", f"{path}{sep}per_page=100&page={page}", None)
        if not isinstance(batch, list):
            raise Refused(f"unexpected reply to GET {path}")
        items += batch
        if len(batch) < 100:
            return items
        page += 1


def read_specs(root: Path) -> dict[str, str]:
    specs: dict[str, str] = {}
    for path in sorted((root / "specs").glob("[0-9][0-9][0-9]-*/specification.md")):
        specs.setdefault(path.parent.name[:3], path.read_text(encoding="utf-8"))
    return specs


def make_plan(call: Call, repo: str, root: Path) -> tuple[Plan, list[Problem]]:
    labels, problems = load_labels(LABELS, (root / LABELS).read_text(encoding="utf-8"))
    sprints, found = parse_sprints(ROADMAP, (root / ROADMAP).read_text(encoding="utf-8"))
    problems += found
    if problems:
        return Plan([], []), problems
    parts = (plan_labels(labels, get_all(call, f"repos/{repo}/labels")),
             plan_milestones(sprints, get_all(call, f"repos/{repo}/milestones?state=all")),
             plan_issues(get_all(call, f"repos/{repo}/issues?state=open"), read_specs(root), sprints))
    return Plan([c for p in parts for c in p.changes], [n for p in parts for n in p.notes]), []


def request(change: Change, repo: str, milestones: dict[int, int]) -> tuple[str, str, dict]:
    """The REST call for one change. Issue PATCH bodies carry `milestone` only; nothing sets state or due date."""
    name = urllib.parse.quote(change.target, safe="")
    if change.kind == "label.create":
        return "POST", f"repos/{repo}/labels", change.payload
    if change.kind == "label.update":
        return "PATCH", f"repos/{repo}/labels/{name}", change.payload
    if change.kind == "milestone.create":
        return "POST", f"repos/{repo}/milestones", change.payload
    if change.kind == "milestone.update":
        return "PATCH", f"repos/{repo}/milestones/{change.target}", change.payload
    if change.kind == "issue.labels":
        return "POST", f"repos/{repo}/issues/{change.target}/labels", change.payload
    if change.kind == "issue.milestone":
        number = milestones.get(change.payload["sprint"])
        if number is None:
            raise Refused(f"no milestone for Sprint {change.payload['sprint']}")
        return "PATCH", f"repos/{repo}/issues/{change.target}", {"milestone": number}
    raise ValueError(change.kind)


def apply(call: Call, repo: str, plan: Plan, out: Callable[[str], None]) -> int:
    changes = sorted(plan.changes, key=lambda c: ORDER.index(c.kind))
    milestones: dict[int, int] = {}
    for change in changes:
        try:
            if change.kind == "issue.milestone" and not milestones:
                for m in get_all(call, f"repos/{repo}/milestones?state=all"):
                    if (n := sprint_number(str(m.get("title", "")))) is not None:
                        milestones.setdefault(n, int(m["number"]))
            call(*request(change, repo, milestones))
        except Refused as err:
            out(f"refused: {change.what}: {err}. Fix the cause, then run the plan again; done changes stay done.")
            return 1
        out(f"done: {change.what}")
    return 0


def main(argv: list[str] | None = None, call: Call = gh_call, out: Callable[[str], None] = print) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--apply", action="store_true", help="make the planned changes")
    parser.add_argument("--repo", default=REPO)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args(argv)
    try:
        plan, problems = make_plan(call, args.repo, args.root)
    except Refused as err:
        out(f"refused: reading {args.repo}: {err}")
        return 1
    if problems:
        for problem in problems:
            out(str(problem))
        out("Board plan: nothing changed; fix the files above first.")
        return 2
    for note in plan.notes:
        out(f"note: {note}")
    if not plan.changes:
        out("Board plan: no change to make.")
        return 0
    if not args.apply:
        for change in sorted(plan.changes, key=lambda c: ORDER.index(c.kind)):
            out(f"plan: {change.what}")
        out(f"Board plan: {len(plan.changes)} change(s). Run with --apply to make them.")
        return 0
    code = apply(call, args.repo, plan, out)
    if code == 0:
        out(f"Board apply: {len(plan.changes)} change(s) made.")
    return code


if __name__ == "__main__":
    sys.exit(main())
