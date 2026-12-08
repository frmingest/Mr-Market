"""S601-AC15: a red night opens one issue, then updates it with the run link. A fake HTTP layer (standard library only)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path[:0] = [
    str(Path(__file__).resolve().parent),
    str(Path(__file__).resolve().parent.parent),
]
from nightly_issue import LABEL, run_url, sync

RUN = "https://github.com/o/r/actions/runs/42"


class FakeHttp:
    """Records each call; answers GET with the made-up issue list."""

    def __init__(self, issues: list | None = None) -> None:
        self.issues = issues or []
        self.calls: list[tuple[str, str, dict | None]] = []

    def __call__(self, method: str, url: str, payload: dict | None = None):
        self.calls.append((method, url, payload))
        return self.issues if method == "GET" else {"html_url": "https://github.com/o/r/issues/7"}


class NightlyIssue(unittest.TestCase):
    def test_s601_ac15_no_open_issue_creates_one(self) -> None:
        http = FakeHttp([])
        sync(http, "o/r", RUN)
        posts = [c for c in http.calls if c[0] == "POST"]
        self.assertEqual(len(posts), 1)
        self.assertTrue(posts[0][1].endswith("/repos/o/r/issues"))
        self.assertIn(RUN, posts[0][2]["body"])
        self.assertEqual(posts[0][2]["labels"], [LABEL])

    def test_s601_ac15_open_issue_gets_the_run_link(self) -> None:
        http = FakeHttp([{"number": 7, "title": "x"}])
        sync(http, "o/r", RUN)
        posts = [c for c in http.calls if c[0] == "POST"]
        self.assertEqual(len(posts), 1)  # a comment, not a second issue
        self.assertTrue(posts[0][1].endswith("/repos/o/r/issues/7/comments"))
        self.assertIn(RUN, posts[0][2]["body"])

    def test_s601_ac15_pull_requests_and_extra_issues_never_duplicate(self) -> None:
        http = FakeHttp([{"number": 3, "pull_request": {}}, {"number": 9}, {"number": 12}])
        sync(http, "o/r", RUN)
        posts = [c for c in http.calls if c[0] == "POST"]
        self.assertEqual(len(posts), 1)
        self.assertTrue(posts[0][1].endswith("/issues/9/comments"))  # the oldest open issue gets it

    def test_s601_ac15_lookup_asks_for_open_labelled_issues(self) -> None:
        http = FakeHttp([])
        sync(http, "o/r", RUN)
        method, url, _ = http.calls[0]
        self.assertEqual(method, "GET")
        self.assertIn(f"labels={LABEL}", url)
        self.assertIn("state=open", url)

    def test_s601_ac15_run_url_from_environment(self) -> None:
        env = {"GITHUB_SERVER_URL": "https://github.com", "GITHUB_REPOSITORY": "o/r", "GITHUB_RUN_ID": "42"}
        self.assertEqual(run_url(env), RUN)


if __name__ == "__main__":
    unittest.main()
