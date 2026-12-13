"""S601-AC6: "CI passed" is honest. Made-up `needs` and a temp workflow (standard library only)."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parent.parent)]
from ci_passed import EXCLUDED, decide, job_ids  # noqa: E402

CI = Path(__file__).resolve().parent.parent.parent / ".github" / "workflows" / "ci.yml"
GATES = ["hygiene", "backend", "migrations", "frontend", "e2e", "secrets", "dependencies", "pr-check"]
WORKFLOW = "name: CI\njobs:\n" + "".join(f"  {j}:\n    runs-on: x\n" for j in [*GATES, "e2e-report", "nightly", "ci-passed"])


def needs(**over: str) -> dict:
    return {j: {"result": over.get(j.replace("-", "_"), "success")} for j in GATES}


class CiPassed(unittest.TestCase):
    def ids(self, text: str = WORKFLOW) -> list[str]:
        return job_ids(text)

    def test_s601_ac6_all_green_passes(self) -> None:
        self.assertEqual(decide(needs(), "pull_request", self.ids()), [])
        self.assertEqual(decide(needs(), "push", self.ids()), [])

    def test_s601_ac6_failed_fails(self) -> None:
        errs = decide(needs(backend="failure"), "pull_request", self.ids())
        self.assertEqual(len(errs), 1)
        self.assertIn("backend", errs[0])

    def test_s601_ac6_cancelled_fails(self) -> None:
        self.assertEqual(len(decide(needs(e2e="cancelled"), "push", self.ids())), 1)

    def test_s601_ac6_skipped_on_pr_fails(self) -> None:
        self.assertEqual(len(decide(needs(frontend="skipped"), "pull_request", self.ids())), 1)
        self.assertEqual(len(decide(needs(pr_check="skipped"), "pull_request", self.ids())), 1)

    def test_s601_ac6_skipped_on_main_fails_except_pr_check(self) -> None:
        self.assertEqual(len(decide(needs(frontend="skipped"), "push", self.ids())), 1)

    def test_s601_ac6_pr_check_skipped_on_main_passes(self) -> None:
        self.assertEqual(decide(needs(pr_check="skipped"), "push", self.ids()), [])

    def test_s601_ac6_unwaited_pre_merge_job_fails(self) -> None:
        text = WORKFLOW.replace("  nightly:", "  brand-new-gate:\n    runs-on: x\n  nightly:")
        errs = decide(needs(), "pull_request", self.ids(text))
        self.assertEqual(len(errs), 1)
        self.assertIn("brand-new-gate", errs[0])

    def test_s601_ac6_exclusion_list_is_pinned(self) -> None:
        self.assertEqual(set(EXCLUDED), {"e2e-report", "ci-passed"})
        text = WORKFLOW.replace("  nightly:", "  nightly-server:\n    runs-on: x\n  nightly-alert:\n    runs-on: x\n  nightly:")
        self.assertEqual(decide(needs(), "push", self.ids(text)), [])

    def test_s601_ac6_ci_passed_skips_schedule(self) -> None:
        text = CI.read_text(encoding="utf-8")
        body = text.split("\n  ci-passed:\n", 1)[1]
        self.assertIn("always() && github.event_name != 'schedule'", body)
        self.assertIn("actions/checkout", body)
        self.assertIn("scripts/ci_passed.py", body)

    def test_s601_ac6_real_workflow_needs_every_pre_merge_job(self) -> None:
        ids = job_ids(CI.read_text(encoding="utf-8"))
        self.assertEqual(decide(needs(), "push", ids), [])

    def test_s003_ac4_a_pr_run_passes_with_the_nightly_protection_job(self) -> None:
        ids = job_ids(CI.read_text(encoding="utf-8"))
        self.assertIn("nightly-protection", ids)
        self.assertEqual(decide(needs(), "pull_request", ids), [])

    def test_s601_ac6_cli_reads_files(self) -> None:
        import json
        import ci_passed

        with tempfile.TemporaryDirectory() as d:
            wf = Path(d) / "ci.yml"
            wf.write_text(WORKFLOW, encoding="utf-8")
            ok = Path(d) / "ok.json"
            ok.write_text(json.dumps(needs()), encoding="utf-8")
            bad = Path(d) / "bad.json"
            bad.write_text(json.dumps(needs(hygiene="failure")), encoding="utf-8")
            self.assertEqual(ci_passed.main(["--needs-file", str(ok), "--event", "push", "--workflow", str(wf)]), 0)
            self.assertEqual(ci_passed.main(["--needs-file", str(bad), "--event", "push", "--workflow", str(wf)]), 1)


if __name__ == "__main__":
    unittest.main()
