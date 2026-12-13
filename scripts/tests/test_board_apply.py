"""S002 look-then-apply tests (S002-AC5). A fake GitHub records every call; no network. Plain unittest."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent)]
from board import Refused, get_all, main

ROADMAP = """# Roadmap

## Sprint 0: Bootstrap (M0 groundwork)

**Goal.** A repo.

**Done test.** A page is live.

## Sprint 1: Walking skeleton (M0)

**Goal.** A world.

**Done test.** Faiz walks.
"""
LABELS = [{"name": "spec", "color": "1d76db", "description": "Kind"}, {"name": "task", "color": "0e8a16", "description": "Kind"},
          {"name": "area:ci-ops", "color": "bfd4f2", "description": "Area"}]
SPEC = "# S002: Board\n\n| | |\n|---|---|\n| Spec issue | #1 |\n| Roadmap sprint | Sprint 0 |\n"


class FakeGitHub:
    """Holds labels, milestones and issues; answers GET pages and applies writes like GitHub does."""

    def __init__(self, refuse_at: int | None = None) -> None:
        self.labels = [{"name": "spec", "color": "ededed", "description": None}, {"name": "wontfix", "color": "ffffff", "description": ""}]
        self.milestones = [{"number": 3, "title": "Sprint 1: Walking skeleton", "description": "old", "state": "open"}]
        self.issues = [{"number": 5, "title": "S002-T1: labels", "labels": [{"name": "task"}], "milestone": None},
                       {"number": 6, "title": "Spec: S002 board", "labels": [], "milestone": None},
                       {"number": 7, "title": "S002-T2: plan", "labels": [], "milestone": None, "pull_request": {}}]
        self.calls: list[tuple[str, str, dict | None]] = []
        self.refuse_at = refuse_at

    def __call__(self, method: str, path: str, payload: dict | None = None):
        self.calls.append((method, path, payload))
        if method == "GET":
            base, _, query = path.partition("?")
            page = int(dict(p.split("=") for p in query.split("&"))["page"])
            items = {"labels": self.labels, "milestones": self.milestones, "issues": self.issues}[base.split("/")[-1]]
            return items if page == 1 else []
        if self.refuse_at is not None and len(self.writes()) == self.refuse_at:
            raise Refused("HTTP 422: Validation Failed")
        kind = path.split("/")[3]
        if kind == "labels" and method == "POST":
            self.labels.append(dict(payload))
        elif kind == "labels":
            label = next(x for x in self.labels if x["name"] == path.split("/")[-1])
            label.update(payload)
        elif kind == "milestones" and method == "POST":
            self.milestones.append({"number": 10 + len(self.milestones), "state": "open", **payload})
        elif kind == "milestones":
            next(m for m in self.milestones if str(m["number"]) == path.split("/")[-1]).update(payload)
        elif path.endswith("/labels"):
            next(i for i in self.issues if i["number"] == int(path.split("/")[-2]))["labels"] += [{"name": n} for n in payload["labels"]]
        else:
            issue = next(i for i in self.issues if i["number"] == int(path.split("/")[-1]))
            issue["milestone"] = next(m for m in self.milestones if m["number"] == payload["milestone"])
        return {}

    def writes(self) -> list[tuple[str, str, dict | None]]:
        return [c for c in self.calls if c[0] != "GET"]


class Apply(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        (root / ".github").mkdir()
        (root / ".github/labels.json").write_text(json.dumps(LABELS))
        (root / "docs/handbook/07-process").mkdir(parents=True)
        (root / "docs/handbook/07-process/roadmap.md").write_text(ROADMAP)
        (root / "specs/002-board").mkdir(parents=True)
        (root / "specs/002-board/specification.md").write_text(SPEC)
        self.root = root

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def run_board(self, github: FakeGitHub, *args: str) -> tuple[int, list[str]]:
        lines: list[str] = []
        code = main(["--root", str(self.root), "--repo", "o/r", *args], call=github, out=lines.append)
        return code, lines

    def test_s002_ac5_no_write_without_apply(self):
        github = FakeGitHub()
        code, lines = self.run_board(github)
        self.assertEqual(code, 0)
        self.assertEqual(github.writes(), [])
        self.assertIn("note: extra label wontfix", lines)
        self.assertIn("plan: #5 milestone Sprint 0: Bootstrap", lines)
        self.assertEqual(lines[-1], "Board plan: 9 change(s). Run with --apply to make them.")

    def test_s002_ac5_apply_order_and_bodies(self):
        github = FakeGitHub()
        code, lines = self.run_board(github, "--apply")
        self.assertEqual(code, 0, lines)
        self.assertEqual([(m, p) for m, p, _ in github.writes()], [
            ("POST", "repos/o/r/labels"), ("POST", "repos/o/r/labels"),
            ("PATCH", "repos/o/r/labels/spec"),
            ("POST", "repos/o/r/milestones"), ("PATCH", "repos/o/r/milestones/3"),
            ("POST", "repos/o/r/issues/5/labels"), ("POST", "repos/o/r/issues/6/labels"),
            ("PATCH", "repos/o/r/issues/5"), ("PATCH", "repos/o/r/issues/6")])
        bodies = {(m, p.split("/")[3]): set(b or {}) for m, p, b in github.writes() if m == "PATCH"}
        self.assertEqual(bodies[("PATCH", "labels")], {"color", "description"})
        self.assertEqual(bodies[("PATCH", "milestones")], {"description"})
        self.assertEqual(bodies[("PATCH", "issues")], {"milestone"})
        self.assertEqual(github.writes()[-1][2], {"milestone": 11})
        self.assertNotIn("DELETE", {m for m, _, _ in github.calls})
        self.assertEqual(lines[-1], "Board apply: 9 change(s) made.")

    def test_s002_ac5_apply_makes_exactly_the_planned_changes(self):
        _, planned = self.run_board(FakeGitHub())
        _, done = self.run_board(FakeGitHub(), "--apply")
        self.assertEqual([x.removeprefix("plan: ") for x in planned if x.startswith("plan: ")],
                         [x.removeprefix("done: ") for x in done if x.startswith("done: ")])

    def test_s002_ac5_an_error_reply_is_a_refusal(self):
        code, lines = self.run_board(lambda method, path, payload=None: {"message": "Bad credentials"})
        self.assertEqual(code, 1)
        self.assertIn("unexpected reply to GET repos/o/r/labels", lines[-1])

    def test_s002_ac5_second_plan_is_empty(self):
        github = FakeGitHub()
        self.assertEqual(self.run_board(github, "--apply")[0], 0)
        code, lines = self.run_board(github)
        self.assertEqual(code, 0)
        self.assertEqual(lines, ["note: extra label wontfix", "Board plan: no change to make."])

    def test_s002_ac5_refused_request_stops(self):
        github = FakeGitHub(refuse_at=4)
        code, lines = self.run_board(github, "--apply")
        self.assertEqual(code, 1)
        self.assertEqual(len(github.writes()), 4)  # three made, the fourth refused, nothing after
        self.assertEqual(lines[-1], "refused: create milestone Sprint 0: Bootstrap: HTTP 422: Validation Failed. "
                                    "Fix the cause, then run the plan again; done changes stay done.")

    def test_s002_ac5_broken_roadmap_changes_nothing(self):
        (self.root / "docs/handbook/07-process/roadmap.md").write_text(ROADMAP.replace("**Done test.** Faiz walks.", ""))
        github = FakeGitHub()
        code, lines = self.run_board(github, "--apply")
        self.assertEqual(code, 2)
        self.assertEqual(github.calls, [])
        self.assertIn("sprint heading has no done test", lines[0])

    def test_s002_ac5_pages_are_walked_until_a_short_page(self):
        pages = {1: [{"n": i} for i in range(100)], 2: [{"n": 100}]}
        calls: list[str] = []

        def call(method, path, payload=None):
            calls.append(path)
            return pages.get(int(path.rsplit("=", 1)[1]), [])

        self.assertEqual(len(get_all(call, "repos/o/r/issues?state=open")), 101)
        self.assertEqual(calls, ["repos/o/r/issues?state=open&per_page=100&page=1",
                                 "repos/o/r/issues?state=open&per_page=100&page=2"])


if __name__ == "__main__":
    unittest.main()
