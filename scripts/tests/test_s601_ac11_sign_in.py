"""S601-AC11: browser tests sign in through the real login (setup project, ignored state, no warning)."""

from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def e2e_job() -> str:
    ci = read(".github/workflows/ci.yml")
    start = ci.index("\n  e2e:\n")
    nxt = re.search(r"\n  [a-z][a-z0-9-]*:\n", ci[start + 1 :])
    return ci[start : start + 1 + nxt.start()] if nxt else ci[start:]


class SignIn(unittest.TestCase):
    def test_s601_ac11_auth_dir_ignored_and_not_uploaded(self) -> None:
        ignore = read(".gitignore").splitlines()
        self.assertIn("frontend/playwright/.auth/", ignore)
        ci = read(".github/workflows/ci.yml")
        paths = re.findall(r"^\s*path: ([^\n]+)$", ci, re.M) + re.findall(r"^\s+(?:- )?(frontend/[^\n]+)$", ci, re.M)
        for p in re.findall(r"^\s*path: ([^\n]+)$", ci, re.M):
            self.assertNotIn("playwright/.auth", p)
            self.assertNotIn(".auth", p)
            self.assertNotEqual(p.strip().rstrip("/"), "frontend")
            self.assertNotEqual(p.strip().rstrip("/"), "frontend/playwright")
        self.assertTrue(paths)

    def test_s601_ac11_setup_project_records_nothing(self) -> None:
        config = read("frontend/playwright.config.ts")
        setup = re.search(r'\{ name: "stack",[^\n]*\n?', config)
        self.assertIsNotNone(setup, "the stack setup project is missing")
        line = setup.group(0)
        self.assertIn('trace: "off"', line)
        self.assertIn('video: "off"', line)
        self.assertIn('screenshot: "off"', line)
        self.assertIn("playwright/.auth/owner.json", read("frontend/playwright.auth.ts"))
        self.assertIn("storageState: AUTH_FILE", config)
        # Every pre-merge project starts from the saved state.
        self.assertRegex(config, r"storageState")
        self.assertIn('dependencies: ["stack"]', config)
        setup_ts = read("frontend/e2e/setup/stack.setup.ts")
        self.assertIn("/api/auth/login", setup_ts)
        self.assertIn("/api/auth/me", setup_ts)
        self.assertIn("storageState", setup_ts)
        # The setup never prints the passphrase or the cookie.
        self.assertNotRegex(setup_ts, r"console\.\w+\([^)]*(passphrase|cookie)", re.I)

    def test_s601_ac11_no_not_started_warning(self) -> None:
        ci = read(".github/workflows/ci.yml")
        self.assertNotIn("NOT started", ci)
        job = e2e_job()
        self.assertNotIn("is NOT started", job)
        # One origin: the gated server on :8000 serves the build; no temporary preview in this job.
        self.assertNotIn("vite preview", job)
        self.assertNotIn("4173", job)
        self.assertNotIn("E2E_FRONTEND_URL", job)
        self.assertIn("E2E_OWNER_PASSPHRASE", job)


class ServerCanSignIn(unittest.TestCase):
    def test_s601_ac11_e2e_server_has_an_owner_hash(self) -> None:
        # The login store keys its rows on OWNER_PASSPHRASE_HASH; without one every sign-in is a 401 (PR #85, run 1).
        job = e2e_job()
        start = job.index("SESSION_SECRET=")
        server = job[start : job.index("nohup uvicorn", start)]
        self.assertIn('OWNER_PASSPHRASE_HASH="$OWNER_PASSPHRASE_HASH"', server)
        self.assertIn("hash_passphrase(secrets.token_hex(32))", job)


if __name__ == "__main__":
    unittest.main()
