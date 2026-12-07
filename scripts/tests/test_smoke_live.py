"""S001-AC19: a red smoke names exactly one cause. Tests of scripts/smoke_live.py (standard library only).

The poll loop gets a fake clock and a fake fetch, so no test waits or opens a socket.
"""

from __future__ import annotations

import itertools
import json
import re
import sys
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
import smoke_live as sl

SMOKE_YML = ROOT / ".github" / "workflows" / "smoke.yml"
LOGIN = "S001-AC18 login screen over https at 390x844, no redirect"
TITLE = "S001-AC16 title is Mr Market and lang is en"


class Causes(unittest.TestCase):
    def test_s001_ac19_each_of_four_causes(self) -> None:
        self.assertEqual(
            sl.name_cause("silent", "def5678", []), "no answer in 5 minutes"
        )
        self.assertEqual(
            sl.name_cause("version", "def5678", []),
            "/version lacks commit def5678 (deploy failed or not finished)",
        )
        self.assertEqual(sl.name_cause("login", "def5678", [LOGIN]), "login screen missing")
        self.assertEqual(
            sl.name_cause("other", "def5678", [TITLE]),
            f"another page check failed: {TITLE}",
        )

    def test_s001_ac19_classify_picks_each_cause_from_what_was_seen(self) -> None:
        exp = "def5678"
        self.assertEqual(sl.classify(False, None, exp, None), "silent")
        self.assertEqual(sl.classify(True, "abc1234", exp, None), "version")
        self.assertEqual(
            sl.classify(True, "unknown", exp, None),
            "version",
            "unknown is a lacking commit too",
        )
        self.assertEqual(
            sl.classify(True, None, exp, None),
            "version",
            "an answer without a commit lacks it",
        )
        self.assertEqual(sl.classify(True, exp, exp, [LOGIN]), "login")
        self.assertEqual(sl.classify(True, exp, exp, [TITLE]), "other")
        self.assertEqual(
            sl.classify(True, exp, exp, []), None, "all green names no cause"
        )

    def test_s001_ac19_one_cause_only(self) -> None:
        exp = "def5678"
        # Everything wrong at once: the order is silent, version, login, other. Exactly one comes back.
        everything = [LOGIN, TITLE, "S001-AC9 /version names the merge commit"]
        self.assertEqual(sl.classify(False, "abc1234", exp, everything), "silent")
        self.assertEqual(sl.classify(True, "abc1234", exp, everything), "version")
        self.assertEqual(sl.classify(True, exp, exp, [TITLE, LOGIN]), "login")
        # A failed version check in the browser run is also a lacking commit, not "another page check".
        self.assertEqual(
            sl.classify(True, exp, exp, ["S001-AC9 /version names the merge commit"]),
            "version",
        )
        line = sl.name_cause(
            sl.classify(True, exp, exp, [TITLE, LOGIN]), exp, [TITLE, LOGIN]
        )
        self.assertNotIn("\n", line)
        self.assertEqual(line, "login screen missing")

    def test_s001_ac19_the_run_that_never_reached_the_pages_still_names_one_cause(
        self,
    ) -> None:
        # npm ci or the browser install failed: no results file. It is the fourth cause, with its reason.
        kind = sl.classify(True, "def5678", "def5678", None)
        self.assertEqual(kind, "other")
        self.assertEqual(
            sl.name_cause(kind, "def5678", None),
            "another page check failed: the page checks did not run",
        )

    def test_s001_ac19_failed_tests_come_from_the_playwright_json(self) -> None:
        report = {
            "errors": [],
            "suites": [
                {
                    "title": "smoke.spec.ts",
                    "specs": [
                        {"title": "good", "ok": True},
                        {"title": TITLE, "ok": False},
                    ],
                    "suites": [
                        {
                            "title": "inner",
                            "specs": [{"title": LOGIN, "ok": False}],
                            "suites": [],
                        }
                    ],
                }
            ],
        }
        self.assertEqual(sl.failed_tests(report), [TITLE, LOGIN])
        self.assertEqual(
            sl.failed_tests({"errors": [{"message": "boom"}], "suites": []}),
            ["the page checks did not run"],
        )
        self.assertEqual(sl.failed_tests({"errors": [], "suites": []}), [])


class Deadline(unittest.TestCase):
    def test_s001_ac19_deadline_is_five_minutes_after_the_push(self) -> None:
        now = datetime(2026, 12, 4, 10, 0, 0, tzinfo=timezone.utc)
        pushed = (
            "2026-12-04T09:13:34+01:00"  # GitHub's head_commit.timestamp has an offset
        )
        self.assertEqual(
            sl.deadline(pushed, now),
            datetime(2026, 12, 4, 8, 18, 34, tzinfo=timezone.utc),
        )

    def test_s001_ac19_without_a_push_time_the_window_starts_now(self) -> None:
        now = datetime(2026, 12, 4, 10, 0, 0, tzinfo=timezone.utc)
        for since in (None, "", "not a time"):
            self.assertEqual(
                sl.deadline(since, now),
                datetime(2026, 12, 4, 10, 5, 0, tzinfo=timezone.utc),
            )


class Polling(unittest.TestCase):
    def run_wait(
        self, answers: list[tuple[bool, str | None]], seconds_left: float = 300
    ):
        clock = itertools.count(0, 10)  # each reading of the clock is 10 s later
        slept: list[float] = []
        calls: list[int] = []
        it = iter(answers)

        def fetch() -> tuple[bool, str | None]:
            calls.append(1)
            return next(it, answers[-1])

        state = sl.wait_for_commit(
            fetch, "def5678", seconds_left, lambda: float(next(clock)), slept.append, 10
        )
        return state, len(calls), slept

    def test_s001_ac19_stops_as_soon_as_the_commit_matches(self) -> None:
        state, calls, slept = self.run_wait([(True, "abc1234"), (True, "def5678")])
        self.assertEqual(
            state, {"answered": True, "commit": "def5678", "expected": "def5678"}
        )
        self.assertEqual((calls, slept), (2, [10]))

    def test_s001_ac19_a_silent_address_ends_silent_after_the_window(self) -> None:
        state, calls, _ = self.run_wait([(False, None)], seconds_left=50)
        self.assertEqual(
            state, {"answered": False, "commit": None, "expected": "def5678"}
        )
        self.assertGreaterEqual(calls, 2)
        self.assertEqual(
            sl.classify(state["answered"], state["commit"], "def5678", None), "silent"
        )

    def test_s001_ac19_an_old_commit_at_the_deadline_is_a_lacking_commit(self) -> None:
        state, _, _ = self.run_wait([(True, "abc1234")], seconds_left=50)
        self.assertEqual(
            sl.classify(state["answered"], state["commit"], "def5678", None), "version"
        )

    def test_s001_ac19_it_asks_once_even_when_the_window_has_passed(self) -> None:
        _, calls, slept = self.run_wait([(True, "abc1234")], seconds_left=-60)
        self.assertEqual((calls, slept), (1, []))

    def test_s001_ac19_answered_once_then_silent_still_counts_as_answered(self) -> None:
        # The last thing seen decides: a deploy that answered with an old commit and then went quiet is silent.
        state, _, _ = self.run_wait([(True, "abc1234"), (False, None)], seconds_left=50)
        self.assertFalse(state["answered"])


class Cli(unittest.TestCase):
    def test_s001_ac19_cause_command_prints_one_line_from_the_files(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            state = Path(d) / "state.json"
            results = Path(d) / "results.json"
            state.write_text(
                json.dumps(
                    {"answered": True, "commit": "def5678", "expected": "def5678"}
                )
            )
            results.write_text(
                json.dumps(
                    {
                        "errors": [],
                        "suites": [
                            {
                                "title": "f",
                                "specs": [{"title": LOGIN, "ok": False}],
                                "suites": [],
                            }
                        ],
                    }
                )
            )
            self.assertEqual(
                sl.cause_line(str(state), str(results), "def5678"), "login screen missing"
            )
            results.write_text(json.dumps({"errors": [], "suites": []}))
            self.assertIsNone(sl.cause_line(str(state), str(results), "def5678"))
            self.assertEqual(
                sl.cause_line(
                    str(Path(d) / "none.json"), str(Path(d) / "none2.json"), "def5678"
                ),
                "another page check failed: the page checks did not run",
            )


class Workflow(unittest.TestCase):
    def setUp(self) -> None:
        self.yml = SMOKE_YML.read_text(encoding="utf-8")

    def test_s001_ac19_workflow_runs_on_push_to_main_by_hand_and_daily_only(
        self,
    ) -> None:
        on = self.yml.split("\non:\n", 1)[1].split("\npermissions:", 1)[0]
        self.assertRegex(on, r"(?m)^  push:\s*\n    branches: \[main\]")
        self.assertRegex(on, r"(?m)^  workflow_dispatch:")
        self.assertRegex(on, r"(?m)^  schedule:\s*\n    - cron:")
        self.assertNotIn(
            "deployment_status",
            on,
            "plan decision 9: a failed deploy sends no status, so no run",
        )
        self.assertEqual(
            len(re.findall(r"(?m)^  [a-z_]+:", on)),
            3,
            "only push, workflow_dispatch and schedule",
        )

    def test_s001_ac19_workflow_waits_for_the_merge_commit_and_reports_the_cause(
        self,
    ) -> None:
        self.assertIn("scripts/smoke_live.py wait", self.yml)
        self.assertIn("github.event.head_commit.timestamp", self.yml)
        self.assertIn("GITHUB_SHA::7", self.yml)
        self.assertIn("scripts/smoke_live.py cause", self.yml)
        self.assertRegex(
            self.yml,
            r"(?s)scripts/smoke_live\.py cause.{0,400}GITHUB_STEP_SUMMARY|GITHUB_STEP_SUMMARY.{0,400}scripts/smoke_live\.py cause",
        )
        self.assertRegex(self.yml, r"if:\s*failure\(\)")


if __name__ == "__main__":
    unittest.main()
