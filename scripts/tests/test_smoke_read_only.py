"""S001-AC10: the smoke test cannot write. A contract test over the three places the smoke touches the live site.

1. The Playwright smoke spec aborts every request that is not a GET and sends none itself.
2. The Python poller sends only GET (checked in the code and against a local server that records the verbs).
3. The workflow holds read-only permissions and has no step that posts, pushes or calls `gh`.
"""

from __future__ import annotations

import re
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
import smoke_live as sl

SPEC = ROOT / "frontend" / "e2e" / "smoke" / "smoke.spec.ts"
SCRIPT = ROOT / "scripts" / "smoke_live.py"
WORKFLOW = ROOT / ".github" / "workflows" / "smoke.yml"

VERBS = ("POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS")


def code_lines(text: str, comment: str) -> str:
    """The text without whole-line comments, so a sentence in a comment never counts as code."""
    return "\n".join(
        line for line in text.splitlines() if not line.strip().startswith(comment)
    )


class Spec(unittest.TestCase):
    def test_s001_ac10_smoke_specs_abort_non_get(self) -> None:
        spec = code_lines(SPEC.read_text(encoding="utf-8"), "//")
        # The guard: any request whose method is not GET is aborted, before it leaves the browser.
        self.assertRegex(
            spec, r'if \(\w+\.method\(\) !== "GET"\) return \w+\.abort\(\)'
        )
        self.assertRegex(spec, r'page\.route\("\*\*/\*"')
        # Nothing in the spec sends a write itself.
        self.assertNotRegex(
            spec,
            r"\.(post|put|patch|delete|fetch|head)\(",
            "the spec calls a request method other than get",
        )
        self.assertNotRegex(
            spec,
            r"newContext|setExtraHTTPHeaders",
            "no second request context that could dodge the guard",
        )
        for verb in VERBS:
            self.assertNotRegex(spec, rf'["\']{verb}["\']', f"the spec names {verb}")

    def test_s001_ac10_every_smoke_test_gets_the_guard(self) -> None:
        spec = SPEC.read_text(encoding="utf-8")
        self.assertRegex(
            spec,
            r"test\.beforeEach\(\s*async \(\{ page \}\) =>",
            "the guard runs before every test",
        )


class Poller(unittest.TestCase):
    def test_s001_ac10_poller_sends_only_get(self) -> None:
        code = code_lines(SCRIPT.read_text(encoding="utf-8"), "#")
        methods = set(re.findall(r'method\s*=\s*["\'](\w+)["\']', code))
        self.assertEqual(methods, {"GET"}, "every request the poller builds names GET")
        self.assertNotRegex(
            code, r"urlopen\([^)]*data\s*=", "a request body turns a GET into a POST"
        )
        self.assertNotRegex(code, r"\bdata\s*=", "no request body anywhere")
        self.assertNotRegex(
            code,
            r"\bhttp\.client\b|\brequests\b|\bsubprocess\b|\bcurl\b",
            "one way to reach the network: urllib with GET",
        )

    def test_s001_ac10_poller_sends_only_get_against_a_server(self) -> None:
        seen: list[str] = []

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                seen.append("GET")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(b'{"commit":"def5678"}')

            def log_message(self, *args: object) -> None:  # quiet
                return

        def record(self: BaseHTTPRequestHandler) -> None:
            seen.append(self.command)
            self.send_response(405)
            self.end_headers()

        for verb in VERBS:
            setattr(Handler, f"do_{verb}", record)
        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f"http://127.0.0.1:{server.server_address[1]}"
            self.assertEqual(sl.fetch_version(base), (True, "def5678"))
            state = sl.wait_for_commit(
                lambda: sl.fetch_version(base),
                "def5678",
                30,
                lambda: 0.0,
                lambda s: None,
                10,
            )
            self.assertEqual(state["commit"], "def5678")
        finally:
            server.shutdown()
            server.server_close()
        self.assertGreaterEqual(len(seen), 2)
        self.assertEqual(set(seen), {"GET"})

    def test_s001_ac10_a_bad_reply_is_an_answer_without_a_commit(self) -> None:
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                self.send_response(502 if self.path == "/version" else 200)
                self.end_headers()
                self.wfile.write(b"<html>bad gateway</html>")

            def log_message(self, *args: object) -> None:
                return

        server = HTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            self.assertEqual(
                sl.fetch_version(f"http://127.0.0.1:{server.server_address[1]}"),
                (True, None),
            )
        finally:
            server.shutdown()
            server.server_close()
        # Nothing listens on port 1: no answer at all.
        self.assertEqual(sl.fetch_version("http://127.0.0.1:1"), (False, None))


class Workflow(unittest.TestCase):
    def setUp(self) -> None:
        self.yml = WORKFLOW.read_text(encoding="utf-8")
        self.code = code_lines(self.yml, "#")

    def test_s001_ac10_workflow_cannot_write(self) -> None:
        perms = re.findall(r"(?m)^\s*permissions:.*(?:\n\s+[a-z-]+: \w+)*", self.code)
        self.assertEqual(
            len(perms), 1, "one permissions block, at the top, never widened per job"
        )
        self.assertEqual(
            re.findall(r"([a-z-]+): (\w+)", perms[0].split(":", 1)[1]),
            [("contents", "read")],
        )
        self.assertNotRegex(
            self.code,
            r"(?m)^\s*(contents|issues|pull-requests|deployments|statuses|checks|actions): write",
        )
        for bad in (
            r"\bgh\b",
            r"git (push|commit|tag)",
            r"curl .*(-X|--request|--data|-d |-F |--form|-T )",
            r"\bwget\b",
            r"secrets\.",
            r"GITHUB_TOKEN",
            r"pull_request_target",
            r"actions/github-script",
            r"upload-release|create-release",
        ):
            self.assertNotRegex(
                self.code, bad, f"a read-only workflow must not match {bad}"
            )

    def test_s001_ac10_workflow_only_reads_the_live_site_through_the_two_smoke_tools(
        self,
    ) -> None:
        self.assertIn("scripts/smoke_live.py", self.code)
        self.assertIn("--project=smoke", self.code)
        self.assertNotRegex(
            self.code,
            r"--project=(?!smoke\b)",
            "no other Playwright project runs against the live site",
        )


if __name__ == "__main__":
    unittest.main()
