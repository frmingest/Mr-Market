"""S001-AC7, AC13, AC14: a task PR names its spec and task, the current rev, and ticks its own box.

Tests of scripts/pr_links.py (standard library only). The pure functions take text; only the command line reads git.
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
import pr_links as pl

SPEC = """# S001 spec

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-03 | First version | | #3 |
| 2 | 2026-12-10 | Reworded AC8 | AC8 retired, AC18 added | #20 |
"""
TASKS_TICKED = "- [x] S001-T1 Make CI green (S001-AC3)\n- [x] S001-T3 Smoke (S001-AC18)\n- [ ] S001-T4 Gate tests\n"
TASKS_OPEN = "- [x] S001-T1 Make CI green (S001-AC3)\n- [ ] S001-T3 Smoke (S001-AC18)\n- [ ] S001-T4 Gate tests\n"


def body(spec: str = "S001, rev 2", task: str = "S001-T3") -> str:
    return f"## Spec and task\n\nKind: task\nSpec: {spec}\nTask: {task}\n\nCloses #8\n"


class Parse(unittest.TestCase):
    def test_s001_ac7_the_body_names_spec_rev_and_task(self) -> None:
        links = pl.parse_links(body())
        self.assertEqual((links.spec, links.rev, links.tasks), ("S001", 2, ("S001-T3",)))

    def test_s001_ac7_a_body_without_the_links_reads_as_none(self) -> None:
        links = pl.parse_links("## In plain words\n\nSomething.\n")
        self.assertEqual((links.spec, links.rev, links.tasks), (None, None, ()))
        links = pl.parse_links("Spec: S001\nTask: none\n")
        self.assertEqual(
            (links.spec, links.rev, links.tasks),
            ("S001", None, ()),
            "no rev, and 'none' is not a task",
        )

    def test_s001_ac13_the_newest_revisions_row_wins(self) -> None:
        self.assertEqual(pl.newest_rev(SPEC), 2)
        self.assertEqual(
            pl.newest_rev(SPEC.replace("| 2 | 2026-12-10", "| 0 | 2026-12-10")), 1
        )

    def test_s001_ac13_a_spec_with_no_revisions_table_has_no_rev(self) -> None:
        self.assertIsNone(pl.newest_rev("# S001\n\nNo table here.\n"))

    def test_s001_ac14_a_task_box_is_ticked_or_open_or_unknown(self) -> None:
        self.assertIs(pl.task_ticked(TASKS_TICKED, "S001-T3"), True)
        self.assertIs(pl.task_ticked(TASKS_OPEN, "S001-T3"), False)
        self.assertIsNone(pl.task_ticked(TASKS_OPEN, "S001-T9"))
        self.assertIs(
            pl.task_ticked("- [X] S001-T3 upper case x counts", "S001-T3"), True
        )
        self.assertIs(
            pl.task_ticked(
                "- [x] S001-T30 a longer id\n- [ ] S001-T3 this one", "S001-T3"
            ),
            False,
            "T3 is not T30",
        )


class Check(unittest.TestCase):
    def test_s001_ac7_a_good_pr_has_no_problem(self) -> None:
        self.assertEqual(pl.check_links(body(), SPEC, TASKS_TICKED), [])

    def test_s001_ac7_missing_spec_or_task_is_named(self) -> None:
        self.assertIn(
            "names no 'Spec: S101, rev N'",
            " ".join(pl.check_links("## x\n", SPEC, TASKS_TICKED)),
        )
        self.assertIn(
            "names no 'Task:",
            " ".join(pl.check_links(body(task="none"), SPEC, TASKS_TICKED)),
        )
        wrong = pl.check_links(body(task="S002-T1"), SPEC, TASKS_TICKED)
        self.assertTrue(any("S002-T1" in e and "S001" in e for e in wrong), wrong)

    def test_s001_ac13_an_old_rev_is_named(self) -> None:
        errors = pl.check_links(body(spec="S001, rev 1"), SPEC, TASKS_TICKED)
        self.assertEqual(len(errors), 1)
        self.assertIn("rev 1", errors[0])
        self.assertIn("newest Revisions row on main is rev 2", errors[0])

    def test_s001_ac13_a_future_rev_is_named_too(self) -> None:
        self.assertEqual(
            len(pl.check_links(body(spec="S001, rev 3"), SPEC, TASKS_TICKED)), 1
        )

    def test_s001_ac14_an_open_box_is_named(self) -> None:
        errors = pl.check_links(body(), SPEC, TASKS_OPEN)
        self.assertEqual(len(errors), 1)
        self.assertIn("S001-T3", errors[0])
        self.assertIn("ticks", errors[0])

    def test_s001_ac14_a_task_missing_from_tasks_md_is_named(self) -> None:
        errors = pl.check_links(body(task="S001-T9"), SPEC, TASKS_TICKED)
        self.assertTrue(
            any("S001-T9 is not a task in tasks.md" in e for e in errors), errors
        )


class Feature(unittest.TestCase):
    """S003-AC10: a PR that names several tasks is judged on every one."""

    BOTH = "S001-T1, S001-T3"

    def test_s003_ac10_every_named_task_ticked_passes(self) -> None:
        self.assertEqual(pl.check_links(body(task=self.BOTH), SPEC, TASKS_TICKED), [])

    def test_s003_ac10_a_later_task_left_open_is_named(self) -> None:
        errors = pl.check_links(body(task=self.BOTH), SPEC, TASKS_OPEN)
        self.assertEqual(len(errors), 1)
        self.assertIn("S001-T3", errors[0])

    def test_s003_ac10_a_later_task_of_another_spec_is_named(self) -> None:
        errors = pl.check_links(body(task="S001-T1, S002-T1"), SPEC, TASKS_TICKED)
        self.assertTrue(any("S002-T1 does not belong to S001" in e for e in errors), errors)


class CommandLine(unittest.TestCase):
    def test_s001_ac7_the_command_line_reads_the_body_and_the_repo_files(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            folder = root / "specs" / "001-bootstrap"
            folder.mkdir(parents=True)
            (folder / "specification.md").write_text(SPEC, encoding="utf-8")
            (folder / "tasks.md").write_text(TASKS_TICKED, encoding="utf-8")
            good = root / "good.md"
            good.write_text(body(), encoding="utf-8")
            bad = root / "bad.md"
            bad.write_text(body(spec="S001, rev 1"), encoding="utf-8")
            self.assertEqual(pl.run(str(good), str(root), None), [])
            errors = pl.run(str(bad), str(root), None)
            self.assertEqual(len(errors), 1)
            self.assertIn("rev 1", errors[0])
            self.assertEqual(
                pl.run(str(root / "nope.md"), str(root), None),
                ["could not read the PR body file"],
            )

    def make_repo(self, root: Path, spec_text: str) -> Path:
        folder = root / "specs" / "001-bootstrap"
        folder.mkdir(parents=True)
        (folder / "specification.md").write_text(spec_text, encoding="utf-8")
        (folder / "tasks.md").write_text(TASKS_TICKED, encoding="utf-8")
        out = root / "body.md"
        out.write_text(body(spec="S001, rev 2"), encoding="utf-8")
        return out

    def test_s001_ac13_the_spec_comes_from_the_base_branch_not_the_pr_copy(self):
        # The PR's own copy says rev 2 is newest (it added the row itself); main says rev 1.
        with tempfile.TemporaryDirectory() as d:
            out = self.make_repo(Path(d), SPEC)
            main_spec = SPEC.split("| 2 |")[0]  # main's table stops at rev 1
            with mock.patch.object(pl, "_git_show", return_value=main_spec) as shown:
                errors = pl.run(str(out), d, "origin/main")
            self.assertEqual(
                shown.call_args.args[1:],
                ("origin/main", "specs/001-bootstrap/specification.md"),
            )
            self.assertEqual(len(errors), 1)
            self.assertIn("newest Revisions row on main is rev 1", errors[0])

    def test_s001_ac13_an_unreadable_base_is_an_error_not_a_pass(self):
        with tempfile.TemporaryDirectory() as d:
            out = self.make_repo(Path(d), SPEC)
            with mock.patch.object(pl, "_git_show", return_value=None):
                errors = pl.run(str(out), d, "origin/main")
            self.assertEqual(len(errors), 1)
            self.assertIn("could not read", errors[0])
            self.assertIn("origin/main", errors[0])


STEP = "A task PR names the current rev and ticks its box"


def ci_step(name: str) -> str:
    """The `run:` block of the named step in ci.yml, as text (no YAML parser, like test_ci_config.py)."""
    ci = (HERE.parent.parent / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    after = ci.split(f"- name: {name}\n", 1)[1]
    block = after.split("        run: |\n", 1)[1]
    lines = []
    for line in block.splitlines():
        if line.strip() and not line.startswith("          "):
            break
        lines.append(line[10:])
    return "\n".join(lines) + "\n"


class CiCall(unittest.TestCase):
    """S003-AC9: the rev and tick check judges a task PR the way the PR check job calls it."""

    def call(self, spec_on_base: str, tasks_in_pr: str, body_text: str) -> subprocess.CompletedProcess:
        with tempfile.TemporaryDirectory() as d:
            work = Path(d) / "repo"
            folder = work / "specs" / "001-bootstrap"
            folder.mkdir(parents=True)
            git = ["git", "-C", str(work), "-c", "user.name=t", "-c", "user.email=t@example.invalid"]
            subprocess.run(["git", "init", "-q", str(work)], check=True)
            (folder / "specification.md").write_text(spec_on_base, encoding="utf-8")
            (folder / "tasks.md").write_text(TASKS_OPEN, encoding="utf-8")
            subprocess.run([*git, "add", "-A"], check=True)
            subprocess.run([*git, "commit", "-q", "-m", "base"], check=True)
            subprocess.run([*git, "update-ref", "refs/remotes/origin/main", "HEAD"], check=True)
            (folder / "tasks.md").write_text(tasks_in_pr, encoding="utf-8")  # the PR's own tick
            tmp = Path(d) / "tmp"
            tmp.mkdir()
            (tmp / "pr_links.py").write_text((HERE.parent / "pr_links.py").read_text(encoding="utf-8"), encoding="utf-8")
            (tmp / "body.md").write_text(body_text, encoding="utf-8")
            script = ci_step(STEP).replace("${{ github.base_ref }}", "main").replace("/tmp/", f"{tmp}/")
            env = {**os.environ, "GITHUB_WORKSPACE": str(work)}
            return subprocess.run(["bash", "-e", "-c", script], cwd=work, env=env, capture_output=True, text=True, check=False)

    def test_s003_ac9_a_current_rev_and_a_ticked_box_pass(self) -> None:
        done = self.call(SPEC, TASKS_TICKED, body())
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
        self.assertIn("PR links: pass", done.stdout)

    def test_s003_ac9_a_stale_rev_fails_and_is_named(self) -> None:
        done = self.call(SPEC, TASKS_TICKED, body(spec="S001, rev 1"))
        self.assertEqual(done.returncode, 1)
        self.assertIn("rev 1", done.stdout)
        self.assertIn("newest Revisions row on main is rev 2", done.stdout)

    def test_s003_ac9_an_unticked_box_fails_and_is_named(self) -> None:
        done = self.call(SPEC, TASKS_OPEN, body())
        self.assertEqual(done.returncode, 1)
        self.assertIn("S001-T3", done.stdout)

    def test_s003_ac9_a_body_with_no_task_line_skips_the_check(self) -> None:
        done = self.call(SPEC, TASKS_OPEN, "Kind: spec\nSpec: S001, rev 1\nTask: none (spec PR)\n\nRefs #3\n")
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
        self.assertIn("skipped", done.stdout)


if __name__ == "__main__":
    unittest.main()
