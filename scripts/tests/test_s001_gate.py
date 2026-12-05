"""S001-AC1 and S001-AC6: the repo's guards are present and wired, and the PR check names what is missing.

Standard library only. These run in CI job "Specs and hygiene" (python3 -m unittest discover).
"""

from __future__ import annotations

import importlib.util
import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
HOOKS = ROOT / ".claude" / "hooks"
SETTINGS = ROOT / ".claude" / "settings.json"
CLAUDE_MD = ROOT / "CLAUDE.md"
CI = ROOT / ".github" / "workflows" / "ci.yml"
TEMPLATE = ROOT / ".github" / "pull_request_template.md"


def load_check_pr():
    """Load .claude/hooks/check_pr.py as it is on disk: the test never copies or patches the hook."""
    spec = importlib.util.spec_from_file_location(
        "check_pr_under_test", HOOKS / "check_pr.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def wired_commands() -> list[str]:
    settings = json.loads(SETTINGS.read_text(encoding="utf-8"))
    return [
        h["command"]
        for groups in settings["hooks"].values()
        for g in groups
        for h in g["hooks"]
    ]


class Guards(unittest.TestCase):
    def test_s001_ac1_every_guard_hook_is_present_and_wired(self) -> None:
        # The guard hooks are the ones CLAUDE.md names in its "Guardrails that will stop you" table.
        named = sorted(
            set(re.findall(r"`hooks/(\w+\.py)`", CLAUDE_MD.read_text(encoding="utf-8")))
        )
        self.assertGreaterEqual(
            len(named), 5, f"CLAUDE.md names too few hooks: {named}"
        )
        commands = wired_commands()
        for hook in named:
            self.assertTrue(
                (HOOKS / hook).is_file(),
                f"{hook} is named in CLAUDE.md but missing from .claude/hooks",
            )
            self.assertTrue(
                any(f"/.claude/hooks/{hook}" in c for c in commands),
                f"{hook} is not wired in .claude/settings.json",
            )

    def test_s001_ac1_hook_tests_and_the_coverage_script_are_in_ci(self) -> None:
        self.assertTrue((HOOKS / "test_hooks.py").is_file())
        self.assertTrue((ROOT / "scripts" / "check_ac_coverage.py").is_file())
        ci = CI.read_text(encoding="utf-8")
        self.assertIn(".claude/hooks/test_hooks.py", ci)
        self.assertIn("scripts/check_ac_coverage.py", ci)
        self.assertIn(".claude/hooks/guard_frozen.py --check", ci)

    def test_s001_ac1_the_hook_tests_pass_and_the_coverage_script_runs_to_the_end(
        self,
    ) -> None:
        for command in (
            [str(HOOKS / "test_hooks.py")],
            [str(ROOT / "scripts" / "check_ac_coverage.py")],
        ):
            done = subprocess.run(
                [sys.executable, *command],
                cwd=ROOT,
                capture_output=True,
                text=True,
                timeout=120,
                check=False,
            )
            self.assertEqual(
                done.returncode,
                0,
                f"{command[0]} failed:\n{done.stdout[-800:]}\n{done.stderr[-800:]}",
            )


class PrCheck(unittest.TestCase):
    def setUp(self) -> None:
        self.hook = load_check_pr()

    def read_main(self, path: str) -> str | None:
        file = ROOT / path
        return file.read_text(encoding="utf-8") if file.is_file() else None

    def good_body(self) -> str:
        headings = re.findall(
            r"^##\s+(.*?)\s*$", TEMPLATE.read_text(encoding="utf-8"), flags=re.MULTILINE
        )
        parts = {
            "In plain words": "A robot checks the live page after every merge. It says hello or names one reason it failed.",
            "Spec and task": "Kind: task\nSpec: S001, rev 1\nTask: S001-T3\n\nCloses #8",
            "Acceptance criteria covered": "| AC | Test | Result |\n|---|---|---|\n| S001-AC10 | test_s001_ac10_x | pass |",
            "How it was verified": "- [x] Script tests\n\nSeen in a browser? not seen",
            "Who reviewed it (agents and skills)": "| Role | Ran? | Result | Why |\n|---|---|---|---|\n"
            "| `truth-checker` | yes | pass | |\n| `spec-checker` | yes | pass | |\n| `constitution-auditor` | yes | pass | |",
            "After merge": "Nothing for Faiz.",
        }
        self.assertEqual(
            headings,
            list(parts),
            "the template's sections changed: update this test body",
        )
        return "\n\n".join(f"## {h}\n\n{parts[h]}" for h in headings) + "\n"

    def run_check(self, body: str, title: str = "S001-T3: a short title") -> list[str]:
        return self.hook.check(
            body, title, ["scripts/smoke_live.py"], str(ROOT), self.read_main
        )

    def test_s001_ac6_a_complete_body_passes(self) -> None:
        self.assertEqual(self.run_check(self.good_body()), [])

    def test_s001_ac6_missing_template_spec_or_task_is_named(self) -> None:
        body = self.good_body()
        # A missing template section is named.
        no_section = re.sub(r"## After merge\n\n.*\n", "", body, flags=re.DOTALL)
        self.assertIn(
            "missing the section '## After merge'", " ".join(self.run_check(no_section))
        )
        # A missing Spec: line is named.
        no_spec = body.replace("Spec: S001, rev 1\n", "")
        self.assertTrue(
            any(
                "names a merged spec: 'Spec: S101, rev N'" in e
                for e in self.run_check(no_spec)
            ),
            self.run_check(no_spec),
        )
        # A missing Task: line is named.
        no_task = body.replace("Task: S001-T3\n", "")
        self.assertTrue(
            any(
                "names its task: 'Task: S101-T3'" in e for e in self.run_check(no_task)
            ),
            self.run_check(no_task),
        )
        # A task that is not in the spec's tasks.md is named.
        wrong_task = body.replace("Task: S001-T3", "Task: S001-T99")
        self.assertTrue(
            any("'S001-T99' is not a task" in e for e in self.run_check(wrong_task)),
            self.run_check(wrong_task),
        )
        # A spec with no folder is named.
        wrong_spec = body.replace("Spec: S001", "Spec: S777")
        self.assertTrue(
            any("'Spec: S777' has no folder" in e for e in self.run_check(wrong_spec)),
            self.run_check(wrong_spec),
        )

    def test_s001_ac6_a_placeholder_and_a_missing_issue_are_named(self) -> None:
        body = self.good_body()
        self.assertTrue(
            any("placeholder" in e for e in self.run_check(body + "<!-- fill me -->"))
        )
        self.assertTrue(
            any("Closes #N" in e for e in self.run_check(body.replace("Closes #8", "")))
        )


if __name__ == "__main__":
    unittest.main()
