"""Tests for check_specs.py, the spec checker (S701-T1: AC1, AC2, AC3, AC6, AC7, AC9's missing base; S701-T2: AC4, AC5). The size report's tests are in test_check_specs_summary.py.

Plain unittest, standard library only, like the other hygiene tests. This folder is scanned by the AC coverage check,
so the made-up spec's IDs are built at run time from NUM and never written out.
"""

from __future__ import annotations

import contextlib
import io
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent.parent)]
from check_specs import check, main

NUM = "703"  # a made-up spec number; IDs are built from it
FOLDER = f"specs/{NUM}-storm-beat"


def ac(n: int, num: str = NUM) -> str:
    return f"S{num}-AC{n}"


def criterion(n: int, title: str = "storm beat", num: str = NUM, gwt: tuple[str, ...] = ("Given", "When", "Then")) -> str:
    body = "".join(f"- **{w}** something\n" for w in gwt)
    return f"### {ac(n, num)} (US1): {title}\n\n{body}- Test level: unit\n\n"


def bare(*criteria: str, extra: str = "") -> str:
    """The title, issue row, plain words, criteria and out of scope: the sections full_spec adds the rest to."""
    return (f"# S{NUM}: Storms\n\n| | |\n|---|---|\n| Spec issue | #1 |\n\n## In plain words\n\nStorms.\n\n"
            f"## Acceptance criteria\n\n{''.join(criteria)}## Out of scope\n\n- Hail.\n{extra}")


SECTIONS = ("User stories", "States that are easy to forget", "Constraints", "Checks every spec answers",
            "Clarifications log", "Revisions")


def full_spec(*criteria: str, states: str = "AC1", checks: str = "No", issue: str = "#1", drop: str = "") -> str:
    """A spec with every template section; `drop` leaves one section out."""
    parts = {
        "User stories": "- US1.\n",
        "States that are easy to forget": f"| State | Covered by |\n|---|---|\n| Empty | AC1 |\n| Phone | {states} |\n",
        "Constraints": "- None.\n",
        "Checks every spec answers": f"| Check | Answer |\n|---|---|\n| **Nudge check.** | {checks} |\n\n"
        "**Game page fields:**\n\n| Field | Answer |\n|---|---|\n| Plain view | |\n",
        "Clarifications log": "| # | Q | A |\n|---|---|---|\n",
        "Revisions": "| Rev |\n|---|\n| 1 |\n",
    }
    tail = "".join(f"## {name}\n\n{body}\n" for name, body in parts.items() if name != drop)
    return bare(*criteria, extra="\n" + tail).replace("| Spec issue | #1 |", f"| Spec issue | {issue} |")


def spec(*criteria: str, extra: str = "") -> str:
    return full_spec(*criteria) + extra


def tasks(*lines: str, table: str = "") -> str:
    return f"# Tasks\n\n## Tasks\n\n{''.join(line + chr(10) for line in lines)}\n## AC coverage\n\n| AC | Tasks |\n|---|---|\n{table}"


def git(root: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(root), *args], check=True, capture_output=True)


class SpecRepo(unittest.TestCase):
    """A throw-away git repo with one made-up spec on main and a work branch; no tests of its own."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        git(self.root, "init", "-q", "-b", "main")
        git(self.root, "config", "user.email", "t@example.invalid")
        git(self.root, "config", "user.name", "t")
        self.write(f"{FOLDER}/specification.md", spec(criterion(1)))
        self.write("specs/_templates/specification.md", "# template\n")
        git(self.root, "add", "-A")
        git(self.root, "commit", "-q", "-m", "base")
        git(self.root, "checkout", "-q", "-b", "work")

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def write(self, rel: str, text: str | bytes) -> None:
        path = self.root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(text, bytes):
            path.write_bytes(text)
        else:
            path.write_text(text, encoding="utf-8")
        git(self.root, "add", rel)  # an untracked file is not judged until it is added (plan decision 2)

    def failures(self, every: bool = False) -> list[str]:
        return check(self.root, "main", every).failures


class SpecChecker(SpecRepo):
    # S701-AC1: word budget
    def test_s701_ac1_changed_spec_over_budget_fails_with_its_count(self) -> None:
        self.write(f"{FOLDER}/specification.md", spec(criterion(1), extra="word " * 1500))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn(f"{FOLDER}/specification.md", out[0])
        self.assertIn("words, over the 1,500-word limit", out[0])

    def test_s701_ac1_changed_plan_over_budget_fails(self) -> None:
        self.write(f"{FOLDER}/plan.md", "word " * 1501)
        out = self.failures()
        self.assertEqual(out, [f"{FOLDER}/plan.md: has 1,501 words, over the 1,500-word limit. Cut 1 words, or split the spec in two."])

    def test_s701_ac1_exactly_the_limit_passes(self) -> None:
        self.write(f"{FOLDER}/plan.md", "word " * 1500)
        self.assertEqual(self.failures(), [])

    def test_s701_ac1_unchanged_spec_over_budget_passes_unless_all(self) -> None:
        self.write(f"{FOLDER}/plan.md", "word " * 1600)
        git(self.root, "add", "-A")
        git(self.root, "commit", "-q", "-m", "plan")
        git(self.root, "checkout", "-q", "main")
        git(self.root, "merge", "-q", "work")  # now on main too: unchanged against main
        git(self.root, "checkout", "-q", "work")
        self.assertEqual(self.failures(), [])
        self.assertEqual(len(self.failures(every=True)), 1)

    def test_s701_ac1_deleted_file_is_not_judged(self) -> None:
        self.write(f"{FOLDER}/plan.md", "word " * 1600)
        git(self.root, "add", "-A")
        git(self.root, "commit", "-q", "-m", "plan")
        git(self.root, "checkout", "-q", "main")
        git(self.root, "merge", "-q", "work")
        git(self.root, "checkout", "-q", "work")
        (self.root / FOLDER / "plan.md").unlink()
        result = check(self.root, "main")
        self.assertEqual((result.judged, result.failures), (0, []))

    def test_s701_ac1_words_are_counted_like_wc(self) -> None:
        self.write(f"{FOLDER}/plan.md", ("a\tb\n\nc  d\n| e | f |\n" * 200) + "z")  # 9 words a block: 1,801
        wc = subprocess.run(["wc", "-w", str(self.root / FOLDER / "plan.md")], capture_output=True, text=True, check=True)
        self.assertEqual(int(wc.stdout.split()[0]), 1801)
        self.assertIn("has 1,801 words", self.failures()[0])

    # S701-AC2: criteria have an ID and Given, When, Then
    def test_s701_ac2_wrong_spec_number_fails(self) -> None:
        other = f"{int(NUM) + 1:03d}"
        self.write(f"{FOLDER}/specification.md", spec(criterion(1), criterion(2, num=other)))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn(f"names {ac(2, other)} in the folder of spec {NUM}", out[0])

    def test_s701_ac2_repeated_id_fails(self) -> None:
        self.write(f"{FOLDER}/specification.md", spec(criterion(1), criterion(1, "again")))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn(f"heads two criteria with {ac(1)}", out[0])

    def test_s701_ac2_heading_without_id_fails(self) -> None:
        self.write(f"{FOLDER}/specification.md", spec(criterion(1), "### A storm with no number\n\n"))
        self.assertIn("criterion heading without an ID", self.failures()[0])

    def test_s701_ac2_live_criterion_without_then_fails(self) -> None:
        self.write(f"{FOLDER}/specification.md", spec(criterion(1, gwt=("Given", "When"))))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn(f"{ac(1)} has no Then line", out[0])

    def test_s701_ac2_then_in_prose_does_not_count(self) -> None:
        self.write(f"{FOLDER}/specification.md", spec(criterion(1, gwt=("Given", "When")) + "Then it rains.\n\n"))
        self.assertIn("has no Then line", self.failures()[0])

    def test_s701_ac2_retired_criterion_needs_no_given(self) -> None:
        retired = f"### {ac(2)} (US1): retired in rev 2, replaced by AC3\n\n"
        manual_retired = f"### {ac(4)} [manual] (US1): retired in rev 2\n\n"
        self.write(f"{FOLDER}/specification.md", spec(criterion(1), retired, criterion(3), manual_retired))
        self.assertEqual(self.failures(), [])

    def test_s701_ac2_headings_outside_the_criteria_section_are_free(self) -> None:
        self.write(f"{FOLDER}/specification.md", spec(criterion(1), extra="\n## Notes\n\n### Any heading\n"))
        self.assertEqual(self.failures(), [])

    # S701-AC3: no status line, no template leftovers
    def test_s701_ac3_status_row_fails(self) -> None:
        self.write(f"{FOLDER}/plan.md", "# Plan\n\n| | |\n|---|---|\n| Status | Draft |\n")
        out = self.failures()
        self.assertEqual(out, [f"{FOLDER}/plan.md:5: carries a status line. Delete it: status lives on the board (rule 10, D-061)."])

    def test_s701_ac3_status_label_line_fails(self) -> None:
        self.write(f"{FOLDER}/tasks.md", "# Tasks\n\n**Status:** draft\n")
        self.assertIn("tasks.md:3: carries a status line", self.failures()[0])

    def test_s701_ac3_the_word_status_in_prose_passes(self) -> None:
        self.write(f"{FOLDER}/plan.md", "Status lives on the board.\n| 6 | A status line is a label | x |\n")
        self.assertEqual(self.failures(), [])

    def test_s701_ac3_template_comment_fails(self) -> None:
        self.write(f"{FOLDER}/plan.md", "# Plan\n<!-- fill me -->\n")
        self.assertIn("plan.md:2: holds an HTML comment", self.failures()[0])

    def test_s701_ac3_placeholder_number_fails(self) -> None:
        placeholder = "S" + "000"
        self.write(f"{FOLDER}/tasks.md", f"# Tasks\n- [ ] T1 ({placeholder}-AC1)\n")
        self.assertIn("tasks.md:2: holds the template's placeholder spec number", self.failures()[0])

    # S701-AC4: sections and tables are filled
    def test_s701_ac4_full_spec_passes(self) -> None:
        self.write(f"{FOLDER}/specification.md", full_spec(criterion(1)))
        self.assertEqual(self.failures(), [])

    def test_s701_ac4_missing_section_fails(self) -> None:
        for name in ("In plain words", "Out of scope", *SECTIONS):
            text = full_spec(criterion(1), drop=name)
            if name in ("In plain words", "Out of scope"):
                text = text.replace(f"## {name}\n", "## Other\n")
            self.write(f"{FOLDER}/specification.md", text)
            out = self.failures()
            self.assertEqual(len(out), 1, (name, out))
            self.assertIn(f'has no "## {name}" section', out[0])

    def test_s701_ac4_empty_states_answer_fails(self) -> None:
        self.write(f"{FOLDER}/specification.md", full_spec(criterion(1), states="  "))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn('the "Phone" row has no answer', out[0])

    def test_s701_ac4_empty_checks_answer_fails(self) -> None:
        self.write(f"{FOLDER}/specification.md", full_spec(criterion(1), checks=""))
        out = self.failures()
        self.assertEqual(len(out), 1, out)  # the game page table below it is not judged
        self.assertIn('the "**Nudge check.**" row has no answer', out[0])

    def test_s701_ac4_spec_issue_without_number_fails(self) -> None:
        for issue in ("#N", "", "to come"):
            self.write(f"{FOLDER}/specification.md", full_spec(criterion(1), issue=issue))
            out = self.failures()
            self.assertEqual(len(out), 1, (issue, out))
            self.assertIn('the "Spec issue" row names no issue number', out[0])

    def test_s701_ac4_extra_sections_are_allowed(self) -> None:
        self.write(f"{FOLDER}/specification.md", full_spec(criterion(1)) + "## Questions for you\n\n1. Rain?\n")
        self.assertEqual(self.failures(), [])

    # S701-AC5: every live criterion has a task
    def spec_with(self, *n: int, retired: tuple[int, ...] = ()) -> None:
        crit = [criterion(i) for i in n] + [f"### {ac(i)} (US1): retired in rev 2\n\n" for i in retired]
        self.write(f"{FOLDER}/specification.md", full_spec(*crit))
        self.write(f"{FOLDER}/plan.md", "# Plan\n")

    def test_s701_ac5_covered_tasks_pass(self) -> None:
        self.spec_with(1, 2)
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [x] S{NUM}-T1 Storm ({ac(1)}) · 2 h", f"- [ ] T2 Rain ({ac(2)})"))
        self.assertEqual(self.failures(), [])

    def test_s701_ac5_live_criterion_with_no_task_fails(self) -> None:
        self.spec_with(1, 2)
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [ ] T1 Storm ({ac(1)})", f"  - notes on {ac(2)} under the task do not count"))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn(f"{ac(2)} has no task", out[0])

    def test_s701_ac5_the_coverage_table_alone_covers_it(self) -> None:
        self.spec_with(1, 2)
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [ ] T1 Storm ({ac(1)})", table=f"| {ac(2)} | T1 |\n"))
        self.assertEqual(self.failures(), [])

    def test_s701_ac5_unknown_id_in_a_task_fails(self) -> None:
        self.spec_with(1)
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [ ] T1 Storm ({ac(1)}, {ac(9)})"))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn(f"names {ac(9)}, which no spec defines", out[0])

    def test_s701_ac5_another_specs_defined_id_passes_and_undefined_fails(self) -> None:
        other = f"{int(NUM) + 1:03d}"
        self.write(f"specs/{other}-hail/specification.md", full_spec(criterion(1, num=other)).replace(f"S{NUM}:", f"S{other}:"))
        self.spec_with(1)
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [ ] T1 Storm ({ac(1)}, serves {ac(1, other)})"))
        self.assertEqual(self.failures(), [])
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [ ] T1 Storm ({ac(1)}, serves {ac(2, other)})"))
        self.assertIn(f"names {ac(2, other)}, which no spec defines", self.failures()[0])

    def test_s701_ac5_duplicate_task_id_fails(self) -> None:
        self.spec_with(1)
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [ ] T1 Storm ({ac(1)})", f"- [ ] S{NUM}-T01 Again ({ac(1)})"))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn("uses task ID T1 twice", out[0])

    def test_s701_ac5_thirteen_tasks_fail(self) -> None:
        self.spec_with(1)
        self.write(f"{FOLDER}/tasks.md", tasks(*[f"- [ ] T{i} Step ({ac(1)})" for i in range(1, 14)]))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn("has 13 tasks, over the limit of 12", out[0])
        self.write(f"{FOLDER}/tasks.md", tasks(*[f"- [ ] T{i} Step ({ac(1)})" for i in range(1, 13)]))
        self.assertEqual(self.failures(), [])

    def test_s701_ac5_tasks_without_a_plan_fail(self) -> None:
        self.spec_with(1)
        (self.root / FOLDER / "plan.md").unlink()
        git(self.root, "add", "-A")
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [ ] T1 Storm ({ac(1)})"))
        out = self.failures()
        self.assertEqual(len(out), 1, out)
        self.assertIn("has no plan.md beside it", out[0])

    def test_s701_ac5_a_retired_id_in_a_task_passes(self) -> None:
        self.spec_with(1, retired=(2,))
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [x] T1 Storm ({ac(1)}, {ac(2)})"))
        self.assertEqual(self.failures(), [])

    def test_s701_ac5_a_changed_spec_alone_checks_its_tasks(self) -> None:
        self.spec_with(1)
        self.write(f"{FOLDER}/tasks.md", tasks(f"- [ ] T1 Storm ({ac(1)})"))
        git(self.root, "commit", "-q", "-m", "tasks")
        git(self.root, "checkout", "-q", "main")
        git(self.root, "merge", "-q", "work")
        git(self.root, "checkout", "-q", "work")
        self.spec_with(1, 2)  # a new criterion, no task for it, tasks.md unchanged
        self.assertIn(f"{ac(2)} has no task", self.failures()[0])

    # S701-AC6: one folder per spec, no copies
    def test_s701_ac6_bad_folder_name_fails(self) -> None:
        self.write("specs/Storms/specification.md", "x\n")
        self.assertEqual(self.failures(), ["specs/Storms: is not named NNN-slug in lower case. Rename it, for example 701-spec-checker."])

    def test_s701_ac6_two_folders_with_one_number_fail(self) -> None:
        self.write(f"specs/{NUM}-hail/specification.md", spec(criterion(1)))
        out = self.failures()
        self.assertTrue(any(f"shares the number {NUM}" in o for o in out), out)

    def test_s701_ac6_folder_without_spec_fails(self) -> None:
        self.write(f"specs/{int(NUM) + 1:03d}-hail/plan.md", "plan\n")
        self.assertTrue(any("has no specification.md" in o for o in self.failures()))

    def test_s701_ac6_copy_names_fail(self) -> None:
        self.write(f"{FOLDER}/specification-v2.md", "x\n")
        self.write(f"{FOLDER}/plan copy.md", "x\n")
        out = self.failures()
        self.assertEqual(len(out), 2, out)
        self.assertTrue(all("is a copy of another file or folder" in o for o in out))

    def test_s701_ac6_templates_and_root_files_are_skipped(self) -> None:
        self.write("specs/decisions.md", "x\n")
        self.write("specs/_templates/plan.md", "<!-- template -->\n")
        self.assertEqual(self.failures(every=True), [])

    def test_s701_ac6_runs_when_nothing_changed(self) -> None:
        git(self.root, "checkout", "-q", "main")
        self.write("specs/Bad/specification.md", "x\n")
        result = check(self.root, "main")
        self.assertEqual(result.judged, 0)
        self.assertEqual(len(result.failures), 1)

    # S701-AC7: each failure says where and what to do
    def test_s701_ac7_failure_lines_name_path_line_and_fix_and_exit_1(self) -> None:
        self.write(f"{FOLDER}/plan.md", "<!-- x -->\n")
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main(["--root", str(self.root), "--base", "main"])
        self.assertEqual(code, 1)
        lines = out.getvalue().splitlines()
        self.assertEqual(lines[0], f"{FOLDER}/plan.md:1: holds an HTML comment left from the template. Write the section and delete the comment.")
        self.assertEqual(lines[-1], "Spec check: 1 problem(s) in 1 spec file(s) judged.")

    def test_s701_ac7_pass_prints_the_count_and_exits_0(self) -> None:
        self.write(f"{FOLDER}/plan.md", "# Plan\n")
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main(["--root", str(self.root), "--base", "main"])
        self.assertEqual((code, out.getvalue()), (0, "Spec check: pass, 1 spec file(s) judged.\n"))

    def test_s701_ac7_unreadable_file_fails_with_its_path(self) -> None:
        self.write(f"{FOLDER}/plan.md", b"\xff\xfe\x00bad")
        self.assertEqual(self.failures(), [f"{FOLDER}/plan.md: cannot be read as UTF-8 text (UnicodeDecodeError). Save it as plain UTF-8 text."])

    # S701-AC9 (script half): a missing base fails, never passes on an empty list
    def test_s701_ac9_missing_base_exits_2(self) -> None:
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main(["--root", str(self.root), "--base", "origin/nowhere"])
        self.assertEqual(code, 2)
        self.assertIn("cannot read the base 'origin/nowhere'", out.getvalue())


if __name__ == "__main__":
    unittest.main()
