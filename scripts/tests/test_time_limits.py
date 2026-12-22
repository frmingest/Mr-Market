"""S601-AC5: time limits hold (the 90-second rule in code and in the words that describe it)."""

from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


class TimeLimits(unittest.TestCase):
    def test_s601_ac5_limit_text_matches_in_docs(self) -> None:
        fixtures = read("frontend/e2e/support/fixtures.ts")
        self.assertRegex(fixtures, r"const SLOW_LIMIT_MS = 90_000;")
        self.assertIn("above 90 s only for tests tagged @slow", fixtures)
        self.assertNotRegex(fixtures, r"above 120 s")
        config = read("frontend/playwright.config.ts")
        self.assertIn("raise its own timeout above 90 s unless it is tagged @slow", config)
        self.assertNotIn("above 120 s", config)
        self.assertRegex(config, r'name: "visual",[^\n]*timeout: 120_000')  # the visual project keeps 120 s
        strategy = read("docs/test-strategy.md")
        self.assertIn("may raise its timeout above 90 s only with the", strategy)
        self.assertIn("no timeout above 90 s without `@slow`", strategy)
        self.assertNotIn("above 120 s", strategy)

    def test_s601_ac8_selftest_project_runs_in_every_shard_command(self) -> None:
        ci = read(".github/workflows/ci.yml")
        runs = re.findall(r"^\s*run: (npx playwright test [^\n]*--shard=[^\n]*)$", ci, re.M)
        self.assertEqual(len(runs), 1)
        self.assertIn("--project=selftest", runs[0])
        config = read("frontend/playwright.config.ts")
        self.assertRegex(config, r'name: "selftest"')
        # The inner config is not an outer project: the outer run never lists inner tests itself.
        self.assertTrue((ROOT / "frontend/e2e/selftest/inner.config.ts").is_file())

    def _e2e_job(self) -> str:
        ci = read(".github/workflows/ci.yml")
        start = ci.index("\n  e2e:\n")
        nxt = re.search(r"\n  [a-z][a-z0-9-]*:\n", ci[start + 1 :])
        return ci[start : start + 1 + nxt.start()] if nxt else ci[start:]

    def test_s601_ac5_shard_step_stops_by_8_minutes_under_job_limit(self) -> None:
        job = self._e2e_job()
        job_limit = int(re.search(r"^    timeout-minutes: (\d+)$", job, re.M).group(1))
        step = re.search(r"- name: Playwright \([^\n]*\n((?:        [^\n]*\n)+)", job).group(1)
        step_limit = int(re.search(r"timeout-minutes: (\d+)", step).group(1))
        self.assertLessEqual(step_limit, 8)
        self.assertLess(step_limit, job_limit)

    def test_s601_ac5_reports_upload_after_a_timeout(self) -> None:
        job = self._e2e_job()
        upload = re.search(r"- uses: actions/upload-artifact@\S+\n        if: ([^\n]+)\n        with:\n          name: blob-report-", job)
        self.assertIsNotNone(upload, "the blob report upload step is missing")
        self.assertIn("!cancelled()", upload.group(1))
        self.assertNotIn("success()", upload.group(1))

    def test_s601_ac5_journeys_stop_at_90_seconds(self) -> None:
        config = read("frontend/playwright.config.ts")
        self.assertRegex(config, r'name: "journeys",[^\n]*timeout: 90_000')

    def test_s601_ac5_ci_records_no_trace_of_a_first_try(self) -> None:
        # Recording every test slowed the 3D ones by about half, with shards close to their 8-minute step.
        config = read("frontend/playwright.config.ts")
        self.assertIn('trace: CI ? "on-first-retry" : "retain-on-failure"', config)
        self.assertIn("retries: CI ? 1 : 0", config)  # without a retry nothing would be traced
        self.assertRegex(config, r'SMOKE_BASE_URL[^\n]*trace: "retain-on-failure"')  # the smoke run has no retry


if __name__ == "__main__":
    unittest.main()
