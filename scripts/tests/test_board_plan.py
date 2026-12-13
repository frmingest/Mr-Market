"""S002 plan tests (S002-AC2, S002-AC3, S002-AC4): pure rules, no network. Plain unittest."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path
from typing import ClassVar

sys.path[:0] = [str(Path(__file__).resolve().parent.parent)]
from board_rules import (
    Label,
    Sprint,
    parse_sprints,
    plan_issues,
    plan_labels,
    plan_milestones,
    roadmap_sprint,
)

REPO = Path(__file__).resolve().parent.parent.parent

ROADMAP = """# Roadmap

## Sprint 0: Bootstrap (M0 groundwork)

**Goal.** A repo with its **board**.

| Spec | Owner |
|---|---|

**Done test.** One page is live.
A push to main is refused.

## Sprint 1: Walking skeleton (M0)

**Goal.** An empty world.

**Done test.** Faiz walks in it.

## Not on this roadmap

- Nothing.
"""
SPRINTS = [Sprint(1, "Sprint 1: Walking skeleton", "Goal. An empty world.\n\nDone test. Faiz walks in it."),
           Sprint(2, "Sprint 2: The practice yard", "Goal. A yard.\n\nDone test. A newcomer finishes it.")]


def spec_text(row: str) -> str:
    return f"# S303: Yard\n\n| | |\n|---|---|\n| Spec issue | #1 |\n| Roadmap sprint | {row} |\n"


def issue(n: int, title: str, labels: tuple[str, ...] = (), milestone: dict | None = None, **extra) -> dict:
    return {"number": n, "title": title, "labels": [{"name": x} for x in labels], "milestone": milestone, **extra}


class Labels(unittest.TestCase):
    def test_s002_ac2_plans_create_update_and_extra_never_a_delete(self):
        wanted = [Label("spec", "1d76db", "Kind: a spec"), Label("area:3d", "bfd4f2", "3D"), Label("bug", "d73a4a", "Bug")]
        github = [{"name": "spec", "color": "EDEDED", "description": None},
                  {"name": "Bug", "color": "D73A4A", "description": "Bug"},
                  {"name": "wontfix", "color": "ffffff", "description": "x"}]
        plan = plan_labels(wanted, github)
        self.assertEqual([c.what for c in plan.changes], ["update label spec (colour, description)", "create label area:3d"])
        self.assertEqual(plan.changes[0].payload, {"color": "1d76db", "description": "Kind: a spec"})
        self.assertEqual(plan.changes[1].payload, {"name": "area:3d", "color": "bfd4f2", "description": "3D"})
        self.assertEqual(plan.notes, ["extra label wontfix"])
        self.assertEqual({c.kind for c in plan.changes}, {"label.create", "label.update"})

    def test_s002_ac2_colour_case_never_plans_an_update(self):
        plan = plan_labels([Label("spec", "1D76DB", "d")], [{"name": "spec", "color": "1d76db", "description": "d"}])
        self.assertEqual(plan.changes, [])

    def test_s002_ac2_nothing_to_do_when_github_matches(self):
        plan = plan_labels([Label("spec", "1d76db", "d")], [{"name": "spec", "color": "1d76db", "description": "d"}])
        self.assertEqual((plan.changes, plan.notes), ([], []))


class Milestones(unittest.TestCase):
    def test_s002_ac3_one_milestone_per_sprint_heading(self):
        sprints, problems = parse_sprints("roadmap.md", ROADMAP)
        self.assertEqual(problems, [])
        self.assertEqual([s.title for s in sprints], ["Sprint 0: Bootstrap", "Sprint 1: Walking skeleton"])
        self.assertEqual(sprints[0].description, "Goal. A repo with its board.\n\nDone test. One page is live. "
                                                 "A push to main is refused.")
        plan = plan_milestones(sprints, [])
        self.assertEqual([c.what for c in plan.changes], ["create milestone Sprint 0: Bootstrap",
                                                          "create milestone Sprint 1: Walking skeleton"])
        self.assertEqual(set(plan.changes[0].payload), {"title", "description"})

    def test_s002_ac3_the_real_roadmap_parses_to_seven_sprints(self):
        text = (REPO / "docs/handbook/07-process/roadmap.md").read_text(encoding="utf-8")
        sprints, problems = parse_sprints("roadmap.md", text)
        self.assertEqual(problems, [])
        self.assertEqual([s.number for s in sprints], list(range(7)))
        self.assertEqual(sprints[0].title, "Sprint 0: Bootstrap")
        self.assertEqual(sprints[6].title, "Sprint 6: Phone, access, trust, and does the method pay?")

    def test_s002_ac3_changed_goal_plans_an_update_matched_by_prefix(self):
        github = [{"number": 4, "title": "Sprint 1: renamed by Faiz", "description": "Goal. Old.", "state": "closed"}]
        plan = plan_milestones(SPRINTS[:1], github)
        self.assertEqual([c.what for c in plan.changes], ["update milestone Sprint 1: renamed by Faiz (description)"])
        self.assertEqual((plan.changes[0].target, plan.changes[0].payload), ("4", {"description": SPRINTS[0].description}))

    def test_s002_ac3_never_closes_renames_or_sets_a_due_date(self):
        github = [{"number": 4, "title": "Sprint 1: Walking skeleton", "description": SPRINTS[0].description + "\r\n",
                   "state": "closed", "due_on": None}]
        self.assertEqual(plan_milestones(SPRINTS[:1], github).changes, [])
        for change in plan_milestones(SPRINTS, [{"number": 4, "title": "Sprint 1: x", "description": ""}]).changes:
            self.assertFalse({"state", "due_on"} & set(change.payload), change)
            if change.kind == "milestone.update":
                self.assertEqual(set(change.payload), {"description"})

    def test_s002_ac3_two_milestones_with_one_prefix_never_make_a_third(self):
        github = [{"number": 8, "title": "Sprint 1: copy", "description": "x"},
                  {"number": 4, "title": "Sprint 1: Walking skeleton", "description": SPRINTS[0].description}]
        self.assertEqual(plan_milestones(SPRINTS[:1], github).changes, [])

    def test_s002_ac3_missing_done_test_fails_with_its_line(self):
        _, problems = parse_sprints("roadmap.md", ROADMAP.replace("**Done test.** Faiz walks in it.", ""))
        expected = ("roadmap.md:13: sprint heading has no done test. Add a "
                    "paragraph starting **Goal.** and one starting **Done test.**")
        self.assertEqual([str(p) for p in problems], [expected])


class Issues(unittest.TestCase):
    specs: ClassVar[dict[str, str]] = {"303": spec_text("Sprint 2, ahead of the practice-yard spec"), "101": spec_text("Sprint N"),
             "905": spec_text("Sprint 9")}

    def plan(self, *issues: dict):
        return plan_issues(list(issues), self.specs, SPRINTS)

    def test_s002_ac4_kind_area_and_sprint_from_the_title(self):
        plan = self.plan(issue(161, "S303-T7: Faiz walks the yard"), issue(153, "Spec: S303 The yard's look", ("spec",)))
        self.assertEqual([c.what for c in plan.changes], ["#153 add area:3d", "#153 milestone Sprint 2: The practice yard",
                                                          "#161 add task, area:3d", "#161 milestone Sprint 2: The practice yard"])
        self.assertEqual(plan.changes[3].payload, {"sprint": 2})
        self.assertEqual(plan.notes, [])

    def test_s002_ac4_area_follows_the_hundreds_digit(self):
        titles = {"S002": "area:ci-ops", "S101": "area:game", "S201": "area:game", "S401": "area:backend",
                  "S501": "area:economy", "S601": "area:ci-ops", "S701": "area:ci-ops", "S801": "area:ci-ops",
                  "S901": "area:compliance"}
        for spec, area in titles.items():
            plan = plan_issues([issue(1, f"Bug: {spec}-AC1 breaks", ("bug",))], {}, SPRINTS)
            self.assertEqual(plan.changes[0].payload, {"labels": [area]}, spec)

    def test_s002_ac4_keeps_faiz_labels_and_milestone(self):
        plan = self.plan(issue(5, "S303-T1: Loader", ("task", "area:docs", "owner:faiz"), {"number": 9, "title": "Sprint 1: x"}))
        self.assertEqual((plan.changes, plan.notes), ([], []))

    def test_s002_ac4_bug_and_decision_without_a_number_get_kind_only(self):
        plan = self.plan(issue(7, "Bug: the gate sticks"), issue(8, "Decide: one service?", ("decision",)))
        self.assertEqual([c.what for c in plan.changes], ["#7 add bug"])
        self.assertEqual(plan.notes, [])

    def test_s002_ac4_not_placed_with_a_reason(self):
        plan = self.plan(issue(1, "Nightly run is red"), issue(2, "Spec: S404 New thing"),
                         issue(3, "Spec: S101 cart", ("spec", "area:game")), issue(4, "S905-T1: x", ("task", "area:compliance")))
        self.assertEqual(plan.notes, [
            "#1 not placed: the title has no known shape (Spec:, SNNN-Tn:, Bug:, Decide:)",
            "#2 not placed: S404 has no spec folder",
            "#3 not placed: S101's Roadmap sprint row names no Sprint N",
            "#4 not placed: the roadmap has no Sprint 9 heading"])
        self.assertEqual([c.what for c in plan.changes], ["#2 add spec, area:backend"])

    def test_s002_ac4_a_spec_number_must_start_a_word(self):
        plan = self.plan(issue(3, "Bug: PASS100 fails", ("bug",)))
        self.assertEqual((plan.changes, plan.notes), ([], []))

    def test_s002_ac4_pull_requests_skipped(self):
        plan = self.plan(issue(9, "S303-T1: loader", pull_request={"url": "x"}))
        self.assertEqual((plan.changes, plan.notes), ([], []))

    def test_s002_ac4_roadmap_row_first_sprint_wins(self):
        self.assertEqual(roadmap_sprint(spec_text("Sprint 2; S401-T8 and S402-T5 wait for it")), 2)
        self.assertIsNone(roadmap_sprint(spec_text("Sprint N")))
        self.assertIsNone(roadmap_sprint("# no row\n"))

    def test_s002_ac4_the_plan_only_adds_labels_and_sets_milestones(self):
        plan = self.plan(issue(161, "S303-T7: walk"), issue(2, "Spec: S303 look"))
        self.assertEqual({c.kind for c in plan.changes}, {"issue.labels", "issue.milestone"})
        for c in plan.changes:
            self.assertIn(set(c.payload), ({"labels"}, {"sprint"}))


if __name__ == "__main__":
    unittest.main()
