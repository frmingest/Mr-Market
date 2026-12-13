"""S001-AC3: "CI passed" is honestly green. Checks the CI and pre-commit config as text (standard library only).

No YAML parser: the hygiene job installs nothing, so these tests read the files with regular expressions.
"""

from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
CI = ROOT / ".github" / "workflows" / "ci.yml"
PRE_COMMIT = ROOT / ".pre-commit-config.yaml"

# The eight gates "CI passed" waits for. e2e-report only reports; nightly is outside "CI passed".
GATES = {"hygiene", "backend", "migrations", "frontend", "e2e", "secrets", "dependencies", "pr-check"}
# Files a CI step may wait for (D-050), with a visible warning. None are left: the e2e server guard on backend/app/main.py
# went with S601-T8, and the fixture guard on scripts/check_fixtures.py with S601-T7 (S402-T4 delivered the script).
FILE_GUARDS: set[str] = set()


def jobs(text: str) -> dict[str, str]:
    """Split the `jobs:` block into {job id: its text}. A job id sits at two spaces of indent."""
    body = text.split("\njobs:\n", 1)[1]
    parts = re.split(r"^  ([a-z0-9-]+):\s*$", body, flags=re.MULTILINE)
    return {parts[i]: parts[i + 1] for i in range(1, len(parts), 2)}


class CiConfig(unittest.TestCase):
    def setUp(self) -> None:
        self.ci = CI.read_text(encoding="utf-8")
        self.pre = PRE_COMMIT.read_text(encoding="utf-8")

    def test_s001_ac3_no_fill_marker_in_ci_or_precommit(self) -> None:
        files = [*sorted(CI.parent.glob("*.yml")), PRE_COMMIT]
        self.assertIn(CI, files)
        for path in files:
            for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
                self.assertNotRegex(line, r"\bFILL\b", f"{path.name}:{n} still has a FILL marker")

    def test_s001_ac3_no_job_switched_off(self) -> None:
        self.assertNotRegex(self.ci, r"(?m)^\s*(-\s+)?if:\s*(\$\{\{\s*)?false\b", "a job or step is switched off with if: false")
        found = jobs(self.ci)
        self.assertTrue(GATES <= set(found), f"missing jobs: {GATES - set(found)}")
        # continue-on-error: only the nightly visual report (D-038).
        for job, text in found.items():
            for step in re.split(r"(?m)^      - ", text):
                if "continue-on-error" in step:
                    self.assertEqual(job, "nightly", f"continue-on-error in job {job}")
                    self.assertTrue(step.startswith("name: Visual comparison"), "continue-on-error on a step other than the visual report")
        self.assertEqual(len(re.findall("continue-on-error", self.ci)), 1)
        # "CI passed" waits for all eight gates and for nothing else.
        needs = re.search(r"needs:\s*\[([^\]]*)\]", found["ci-passed"])
        self.assertIsNotNone(needs)
        assert needs is not None
        self.assertEqual({n.strip() for n in needs.group(1).split(",")}, GATES)
        # Only the allowed file guards (none today); each names its file and prints ::warning::.
        guards = re.findall(r"if \[ -f ([^ \]]+) \]", self.ci)
        self.assertEqual(set(guards), FILE_GUARDS, guards)
        self.assertEqual(len(guards), len(FILE_GUARDS), "an extra file guard would hide a missing file")
        for m in re.finditer(r"if \[ -f ([^ \]]+) \]", self.ci):
            end = re.compile(r"\bfi\b").search(self.ci, m.end())
            self.assertIsNotNone(end, f"guard on {m.group(1)} never closes")
            assert end is not None
            self.assertIn("::warning::", self.ci[m.start() : end.start()], f"guard on {m.group(1)} prints no warning")

    def test_s701_ac9_hygiene_runs_the_spec_checker_against_origin_main(self) -> None:
        hygiene = jobs(self.ci)["hygiene"]
        self.assertIn("fetch-depth: 0", hygiene)
        step = re.search(r"(?m)^\s+run: python3 scripts/check_specs\.py (.*)$", hygiene)
        self.assertIsNotNone(step, "the hygiene job does not run scripts/check_specs.py")
        assert step is not None
        args = step.group(1)
        self.assertIn("--base origin/main", args)
        self.assertIn('--summary "$GITHUB_STEP_SUMMARY"', args)
        self.assertNotIn("--all", args)  # changed files only (S701 clarification 1)
        self.assertNotIn("|| ", args)  # a failure fails the job and so "CI passed"

    def test_s002_ac1_hygiene_runs_the_board_check(self) -> None:
        hygiene = jobs(self.ci)["hygiene"]
        step = re.search(r"(?m)^\s+run: python3 scripts/check_board\.py(.*)$", hygiene)
        self.assertIsNotNone(step, "the hygiene job does not run scripts/check_board.py")
        assert step is not None
        self.assertNotIn("|| ", step.group(1))  # a failure fails the job and so "CI passed"

    def test_s601_ac10_fixture_check_has_no_skip_guard(self) -> None:
        backend = jobs(self.ci)["backend"]
        step = re.search(r"(?ms)^      - name: The demo world the browser tests use[^\n]*\n(.*?)(?=^      - |\Z)", backend)
        self.assertIsNotNone(step, "the backend job has no sample-town comparison step")
        assert step is not None
        body = step.group(1)
        self.assertRegex(body, r"run: python -m scripts\.check_fixtures --check\s*$", "the comparison must run as the step's only command")
        self.assertNotIn("if [", body, "a guard would let a missing comparison pass")
        self.assertNotIn("SKIPPED", body)
        self.assertNotIn("::warning::", body)
        # The step runs in backend/, where the script lives, so a missing script fails the step.
        self.assertRegex(backend, r"working-directory: backend")
        self.assertTrue((ROOT / "backend" / "scripts" / "check_fixtures.py").is_file())

    def test_s001_ac3_pinned_versions_agree(self) -> None:
        pkg = json.loads((ROOT / "frontend" / "package.json").read_text(encoding="utf-8"))
        lock = json.loads((ROOT / "frontend" / "package-lock.json").read_text(encoding="utf-8"))
        wanted = pkg["devDependencies"]["@playwright/test"]
        self.assertRegex(wanted, r"^\d+\.\d+\.\d+$", "@playwright/test must be an exact version")
        self.assertEqual(lock["packages"]["node_modules/@playwright/test"]["version"], wanted)
        images = re.findall(r"image: mcr\.microsoft\.com/playwright:v([0-9.]+)-noble", self.ci)
        env_image = re.search(r"PLAYWRIGHT_IMAGE: mcr\.microsoft\.com/playwright:v([0-9.]+)-noble", self.ci)
        self.assertIsNotNone(env_image)
        assert env_image is not None
        self.assertEqual([env_image.group(1)] + images, [wanted] * 2, "env.PLAYWRIGHT_IMAGE and the nightly container must equal @playwright/test")

        gitleaks = set(re.findall(r"gitleaks/releases/download/v([0-9.]+)/|gitleaks_([0-9.]+)_linux", self.ci))
        ci_versions = {v for pair in gitleaks for v in pair if v}
        self.assertEqual(len(ci_versions), 1, ci_versions)
        pre_gitleaks = re.search(r"gitleaks/gitleaks\s*\n\s*rev: v([0-9.]+)", self.pre)
        self.assertIsNotNone(pre_gitleaks)
        assert pre_gitleaks is not None
        self.assertEqual({pre_gitleaks.group(1)}, ci_versions)

        ruff = re.search(r"(?m)^ruff==([0-9.]+)", (ROOT / "backend" / "requirements-dev.txt").read_text(encoding="utf-8"))
        pre_ruff = re.search(r"ruff-pre-commit\s*\n\s*rev: v([0-9.]+)", self.pre)
        self.assertIsNotNone(ruff)
        self.assertIsNotNone(pre_ruff)
        assert ruff is not None and pre_ruff is not None
        self.assertEqual(pre_ruff.group(1), ruff.group(1))


class RootDockerfile(unittest.TestCase):
    """S001-AC17: the image build takes no key. Reads the Dockerfile and the frontend build config as text."""

    def test_s001_ac17_dockerfile_takes_no_key_argument(self) -> None:
        dockerfile = (ROOT / "Dockerfile").read_text(encoding="utf-8")
        code = [ln for ln in dockerfile.splitlines() if not ln.lstrip().startswith("#")]
        for n, line in enumerate(code, 1):
            if re.match(r"\s*(ARG|ENV)\b", line, re.IGNORECASE):
                self.assertNotRegex(line, r"VITE_|KEY|SECRET|TOKEN|PASSWORD", f"Dockerfile ARG/ENV line {n}: {line.strip()}")
        self.assertRegex(dockerfile, r"(?m)^ARG RAILWAY_GIT_COMMIT_SHA\s*$")
        # No VITE_ variable in the frontend build config or source (a VITE_ value is inlined into the bundle).
        frontend = ROOT / "frontend"
        names = ["vite.config.ts", "package.json", "index.html"]
        files = [frontend / n for n in names] + [ROOT / "Dockerfile", ROOT / "railway.json"] + sorted((frontend / "src").rglob("*.ts*"))
        for path in files:
            if path.is_file():
                self.assertNotIn("VITE_", path.read_text(encoding="utf-8"), f"{path.relative_to(ROOT)} names a VITE_ variable")

    def test_s001_ac17_every_dockerfile_copy_source_exists_and_the_image_serves_the_build(self) -> None:
        dockerfile = (ROOT / "Dockerfile").read_text(encoding="utf-8")
        for line in dockerfile.splitlines():
            m = re.match(r"COPY\s+(?!--from)(?:--\S+\s+)*(\S+)\s+\S+\s*$", line)
            if m:
                self.assertTrue((ROOT / m.group(1)).exists(), f"COPY source missing: {m.group(1)}")
        self.assertIn("ENV FRONTEND_DIST_DIR=/app/frontend/dist", dockerfile)
        self.assertIn("COPY --from=web /app/dist frontend/dist", dockerfile)
        self.assertIn("backend-entrypoint.sh", dockerfile)
        railway = json.loads((ROOT / "railway.json").read_text(encoding="utf-8"))
        self.assertEqual(railway["build"]["dockerfilePath"], "Dockerfile")
        self.assertEqual(railway["deploy"]["healthcheckPath"], "/ready")
        for gone in ("frontend/Dockerfile", "frontend/railway.json", "backend/Dockerfile"):
            self.assertFalse((ROOT / gone).exists(), gone)


class NightlyAlert(unittest.TestCase):
    """S601-AC15 (plan decision 9): `issues: write` exists in the nightly-alert job and nowhere else."""

    def setUp(self) -> None:
        self.ci = CI.read_text(encoding="utf-8")

    def test_s601_ac15_only_alert_job_has_issues_write(self) -> None:
        self.assertEqual(len(re.findall(r"issues:\s*write", self.ci)), 1)
        self.assertNotIn("issues: write", self.ci.split("\njobs:\n", 1)[0])
        job = jobs(self.ci)["nightly-alert"]
        self.assertIn("issues: write", job)
        self.assertIn("contents: read", job)
        self.assertRegex(job, r"needs:\s*\[nightly, nightly-server, nightly-protection\]")
        self.assertIn("failure() && github.event_name == 'schedule'", job)
        self.assertIn("GH_TOKEN: ${{ github.token }}", job)
        self.assertIn("scripts/nightly_issue.py", job)
        self.assertNotRegex(self.ci.split("\njobs:\n", 1)[0], r"issues:")


class NightlyServer(unittest.TestCase):
    """S601-AC13 (plan decisions 6 and 7): a nightly leg with its own database and server times the world."""

    def setUp(self) -> None:
        self.ci = CI.read_text(encoding="utf-8")
        self.found = jobs(self.ci)

    def test_s601_ac13_nightly_server_job_runs_slow_and_timing_on_a_local_stack(self) -> None:
        job = self.found["nightly-server"]
        self.assertIn("if: github.event_name == 'schedule'", job)
        self.assertIn("image: postgres:16", job)
        self.assertIn("alembic upgrade head", job)
        for setting in ("APP_ENV=test", "SAMPLE_MODE=true", 'TEST_OWNER_PASSPHRASE="$E2E_OWNER_PASSPHRASE"', "LOGIN_LIMIT_PER_CALLER=50", "LOGIN_LIMIT_ALL=200"):
            self.assertIn(setting, job)
        self.assertIn("secrets.token_hex(32)", job, "a per-run SESSION_SECRET")
        # Local to the runner, never a deployed backend.
        self.assertIn("--host 127.0.0.1 --port 8000", job)
        self.assertNotRegex(job, r"railway|SMOKE_BASE_URL|https://")
        self.assertNotIn("MM_FAKE_API", job)
        self.assertRegex(job, r"npx playwright test --project=slow ")
        self.assertRegex(job, r"npx playwright test --project=timing ")
        self.assertIn("--world-timings", job)
        self.assertIn("scripts/e2e_summary.py", job)
        self.assertNotIn("continue-on-error", job, "report-only through the script, never a switched-off step")
        # No cookie in an artifact: traces off, and only the report and the timings are uploaded.
        self.assertRegex(job, r"--project=timing[^\n]*--trace=off")
        self.assertRegex(job, r"--project=slow[^\n]*--trace=off")
        upload = job.split("name: nightly-server-report", 1)[1]
        self.assertNotRegex(upload, r"frontend/test-results\s*$|frontend/test-results/?\n", "the whole test-results folder is uploaded")
        self.assertIn("frontend/test-results/world-ms.json", upload)

    def test_s601_ac12_slow_step_names_an_empty_run_and_the_gate_bites_nightly(self) -> None:
        job = self.found["nightly-server"]
        slow = re.search(r"npx playwright test --project=slow [^\n]*", job)
        self.assertIsNotNone(slow)
        assert slow is not None
        self.assertIn("--pass-with-no-tests", slow.group(0))
        self.assertIn("./e2e/support/slowGate.ts", slow.group(0))
        self.assertRegex(job, r"npx playwright test --project=selftest-nightly")
        config = (ROOT / "frontend" / "playwright.config.ts").read_text(encoding="utf-8")
        self.assertRegex(config, r'name: "selftest-nightly", testMatch: "selftest/nightly/\*\.spec\.ts"')
        gate = (ROOT / "frontend" / "e2e" / "selftest" / "nightly" / "slow-gate.spec.ts").read_text(encoding="utf-8")
        self.assertIn("S601-AC12: no @slow test fails the slow step, naming it", gate)

    def test_s601_ac14_first_slow_journey_exists_and_runs_nightly_only(self) -> None:
        spec = (ROOT / "frontend" / "e2e" / "journeys" / "owner-session.spec.ts").read_text(encoding="utf-8")
        self.assertIn("S601-AC14: sign in, open the world answer, sign out", spec)
        self.assertIn('tag: "@slow"', spec)
        self.assertIn("frontend/nightly-server.json", self.found["nightly-server"].split("name: nightly-server-report", 1)[1])

    def test_s601_ac13_nightly_keeps_visual_only(self) -> None:
        job = self.found["nightly"]
        self.assertNotIn("--project=slow", job)
        self.assertIn("--project=visual", job)

    def test_s601_ac13_timing_project_runs_the_world_timing_spec(self) -> None:
        config = (ROOT / "frontend" / "playwright.config.ts").read_text(encoding="utf-8")
        # testIgnore: the gate's self-test lives in selftest/nightly/ and names "@slow" in its titles.
        self.assertRegex(config, r'name: "timing", testMatch: "nightly/\*\*/\*\.spec\.ts", testIgnore: "selftest/\*\*", grep: /@slow/')
        spec = (ROOT / "frontend" / "e2e" / "nightly" / "world-timing.spec.ts").read_text(encoding="utf-8")
        self.assertIn("S601-AC13: 100 world requests give a p95 in the summary", spec)
        self.assertIn("@slow", spec)


class NightlyProtection(unittest.TestCase):
    """S003-AC4 (plan decision 5): the protection check runs every night and by hand; a red night alerts."""

    def setUp(self) -> None:
        self.ci = CI.read_text(encoding="utf-8")
        self.found = jobs(self.ci)

    def test_s003_ac4_protection_job_runs_nightly_and_by_hand_and_alerts(self) -> None:
        job = self.found.get("nightly-protection", "")
        self.assertIn("scripts/check_protection.py", job)
        self.assertIn("github.event_name == 'schedule' || github.event_name == 'workflow_dispatch'", job)
        self.assertIn("GH_TOKEN: ${{ github.token }}", job)
        self.assertIn("contents: read", job)
        self.assertNotIn("write", job)
        self.assertRegex(job, r"timeout-minutes:\s*2\b")
        alert = self.found["nightly-alert"]
        self.assertIn("nightly-protection", re.search(r"needs:\s*\[([^\]]*)\]", alert).group(1))
        # A run by hand shows its reasons in that run only: the alert stays schedule-only.
        self.assertIn("failure() && github.event_name == 'schedule'", alert)

    def test_s003_ac4_the_schedule_and_by_hand_triggers_exist(self) -> None:
        on = self.ci.split("\njobs:\n", 1)[0]
        self.assertIn("schedule:", on)
        self.assertIn("workflow_dispatch:", on)


class PrCheckIssueAndLinks(unittest.TestCase):
    """S003-AC8 (plan decision 9): the PR check job runs the issue check and the rev and tick check from the base."""

    def setUp(self) -> None:
        self.job = jobs(CI.read_text(encoding="utf-8"))["pr-check"]

    def test_s003_ac8_pr_check_runs_issue_and_links_checks_from_the_base_branch(self) -> None:
        base = 'git show "origin/${{ github.base_ref }}:'
        self.assertIn(base + 'scripts/check_linked_issue.py" > /tmp/check_linked_issue.py', self.job)
        self.assertIn(base + 'scripts/pr_links.py" > /tmp/pr_links.py', self.job)
        self.assertIn(base + '.claude/hooks/check_pr.py" > /tmp/check_pr.py', self.job)
        self.assertIn("python3 /tmp/check_linked_issue.py --body-file /tmp/body.md", self.job)
        self.assertRegex(self.job, r'python3 /tmp/pr_links.py --body-file /tmp/body.md .*--base "origin/\$\{\{ github.base_ref \}\}"')
        self.assertNotIn("python3 scripts/", self.job, "every judge comes from the base branch")
        self.assertIn("GH_TOKEN: ${{ github.token }}", self.job)
        self.assertIn("issues: read", self.job)
        self.assertNotIn(": write", self.job)
        # The body and title reach the shell only through env, never interpolated into a run line.
        self.assertNotRegex(self.job, r"run:[^\n]*github\.event\.pull_request")
        self.assertIn("BODY: ${{ github.event.pull_request.body }}", self.job)
        # A failed earlier step never hides the later judges.
        self.assertEqual(self.job.count("if: ${{ !cancelled() }}"), 2)

    def test_s003_ac8_ci_passed_still_waits_for_pr_check(self) -> None:
        body = jobs(CI.read_text(encoding="utf-8"))["ci-passed"]
        self.assertIn("pr-check", re.search(r"needs:\s*\[([^\]]*)\]", body).group(1))


if __name__ == "__main__":
    unittest.main()
