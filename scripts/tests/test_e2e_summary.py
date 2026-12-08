"""S601-AC7 and S601-AC13: the run summary and the p95. A made-up merged report (standard library only)."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [
    str(Path(__file__).resolve().parent),
    str(Path(__file__).resolve().parent.parent),
]
from e2e_summary import NOT_MEASURED, main, p95, render, slowest

NOW = "2026-12-07T12:00:00Z"
FRESH = "2026-12-07T11:30:00.000Z"
OLD = "2026-12-05T09:00:00.000Z"


def mk(
    title: str, secs: float, project: str = "desktop", ann: list | None = None
) -> dict:
    return {
        "title": title,
        "tests": [
            {
                "projectName": project,
                "annotations": ann or [],
                "results": [{"duration": secs * 1000}],
            }
        ],
    }


def report(tests: list[dict], start: str = FRESH) -> dict:
    return {"stats": {"startTime": start}, "suites": [{"title": "f", "specs": tests}]}


def draw(place: str, n: int, budget: int) -> dict:
    return {
        "type": "draw-calls",
        "description": f"{place}: {n} of {budget} (headless count)",
    }


def tris(place: str, n: int, budget: int) -> dict:
    return {
        "type": "triangles",
        "description": f"{place}: {n} of {budget} (headless count)",
    }


def taps(task: str, n: int, limit: int) -> dict:
    return {"type": "taps", "description": f"{task}: {n} (limit {limit})"}


class RunSummary(unittest.TestCase):
    def out(self, rep: dict) -> str:
        return render(rep, now=NOW, max_age_hours=3)

    def test_s601_ac7_draw_calls_against_budget(self) -> None:
        text = self.out(
            report(
                [
                    mk(
                        "a",
                        1,
                        ann=[draw("courtyard", 90, 150), draw("holding-land", 0, 120)],
                    )
                ]
            )
        )
        self.assertIn("| courtyard | 90 | 150 |", text)
        self.assertIn("| holding-land | 0 | 120 |", text)  # a measured zero is a zero

    def test_s301_ac5_triangles_line_beside_draws(self) -> None:
        text = self.out(
            report(
                [
                    mk(
                        "a",
                        1,
                        ann=[
                            draw("practice-yard desktop", 19, 150),
                            tris("practice-yard desktop", 2500, 200000),
                            tris("practice-yard phone", 1600, 100000),
                        ],
                    )
                ]
            )
        )
        self.assertIn("| practice-yard desktop | 19 | 150 |", text)
        tri = text.split("### Triangles per place")[1].split("###")[0]
        self.assertIn("| practice-yard desktop | 2500 | 200000 |", tri)
        self.assertIn("| practice-yard phone | 1600 | 100000 |", tri)

    def test_s301_ac5_no_triangle_annotation_says_not_measured(self) -> None:
        text = self.out(report([mk("a", 1, ann=[draw("courtyard", 9, 150)])]))
        tri = text.split("### Triangles per place")[1].split("###")[0]
        self.assertIn(NOT_MEASURED, tri)
        self.assertNotIn("| 0 |", tri)
        stale = render(report([mk("a", 1, ann=[tris("x", 5, 9)])], start=OLD), now=NOW, max_age_hours=3)
        self.assertNotIn("| x |", stale)

    def test_s601_ac7_taps_against_limit(self) -> None:
        text = self.out(
            report(
                [
                    mk(
                        "a",
                        1,
                        ann=[taps("open the book", 2, 3), taps("open the book", 2, 3)],
                    )
                ]
            )
        )
        self.assertIn("- open the book: 2 (limit 3)", text)
        self.assertEqual(
            text.count("open the book"), 1
        )  # same line from two shards shows once

    def test_s601_ac7_test_without_duration_is_left_out_not_zero(self) -> None:
        report = {
            "suites": [
                {
                    "title": "no time",
                    "tests": [{"projectName": "desktop", "results": [{}]}],
                },
                {
                    "title": "float time",
                    "tests": [
                        {"projectName": "phone", "results": [{"duration": 2500.0}]}
                    ],
                },
            ]
        }
        self.assertEqual(slowest(report), [(2, "phone", "float time")])

    def test_s601_ac7_eight_slowest(self) -> None:
        tests = [mk(f"t{i}", i) for i in range(1, 12)]
        text = self.out(report(tests))
        slow = text.split("### Slowest tests")[1]
        lines = [x for x in slow.splitlines() if x.startswith("- ")]
        self.assertEqual(len(lines), 8)
        self.assertEqual(lines[0], "- 11 s [desktop] t11")
        self.assertEqual(lines[-1], "- 4 s [desktop] t4")

    def test_s601_ac7_empty_section_not_measured(self) -> None:
        text = self.out(report([]))
        for head in ("Draw calls per place", "Taps from a cold load", "Slowest tests"):
            section = text.split(head)[1].split("###")[0]
            self.assertIn(NOT_MEASURED, section, head)
            self.assertNotIn("| 0 |", section)
        only_draws = self.out(report([mk("a", 1, ann=[draw("courtyard", 9, 150)])]))
        self.assertIn(
            NOT_MEASURED, only_draws.split("Taps from a cold load")[1].split("###")[0]
        )
        self.assertNotIn(NOT_MEASURED, only_draws.split("Slowest tests")[1])

    def test_s601_ac7_other_run_not_measured(self) -> None:
        old = report(
            [mk("a", 9, ann=[draw("courtyard", 90, 150), taps("x", 1, 2)])], start=OLD
        )
        text = self.out(old)
        self.assertEqual(text.count(NOT_MEASURED), 4)
        self.assertNotIn("courtyard", text)
        self.assertNotIn("9 s", text)
        no_time = {
            "suites": report([mk("a", 9)])["suites"]
        }  # no start time: cannot say it is this run's
        self.assertEqual(self.out(no_time).count(NOT_MEASURED), 4)

    def test_s601_ac7_cli_writes_summary_and_missing_file_is_not_measured(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            rep = Path(d) / "merged.json"
            rep.write_text(json.dumps(report([mk("a", 2, ann=[taps("x", 1, 2)])])))
            out = Path(d) / "summary.md"
            self.assertEqual(main([str(rep), "--summary", str(out), "--now", NOW]), 0)
            self.assertIn("- x: 1 (limit 2)", out.read_text())
            out.unlink()
            gone = Path(d) / "none.json"
            self.assertEqual(main([str(gone), "--summary", str(out), "--now", NOW]), 0)
            self.assertEqual(out.read_text().count(NOT_MEASURED), 4)


class WorldP95(unittest.TestCase):
    def test_s601_ac13_p95_nearest_rank(self) -> None:
        self.assertEqual(
            p95([float(i) for i in range(1, 101)]), 95.0
        )  # rank ceil(.95*100) = 95
        self.assertEqual(
            p95([float(i) for i in range(100, 0, -1)]), 95.0
        )  # order does not matter
        self.assertEqual(p95([0.0] * 100), 0.0)  # a measured zero stays zero
        self.assertEqual(p95([float(i) for i in range(1, 201)]), 190.0)

    def test_s601_ac13_under_100_not_measured(self) -> None:
        self.assertIsNone(p95([1.0] * 99))
        self.assertIsNone(p95([]))
        text = render(report([]), now=NOW, max_age_hours=3, world_ms=[1.0] * 99)
        self.assertIn("### World p95", text)
        self.assertIn(NOT_MEASURED, text.split("### World p95")[1])
        full = render(report([]), now=NOW, max_age_hours=3, world_ms=[250.0] * 100)
        self.assertIn("p95 250 ms against 300 ms (report only)", full)
        self.assertNotIn("### World p95", render(report([]), now=NOW, max_age_hours=3))


if __name__ == "__main__":
    unittest.main()
