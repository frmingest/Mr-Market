"""S003-AC5 to S003-AC7, S003-AC10: the issue a PR closes is the right one. Made-up IDs are built at run time so the AC
coverage scan never sees a literal ID no spec defines. Standard library only."""

from __future__ import annotations

import io
import json
import sys
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

sys.path[:0] = [
    str(Path(__file__).resolve().parent),
    str(Path(__file__).resolve().parent.parent),
]
import check_linked_issue as cli
from check_linked_issue import ReadError, github_issue, judge_issue, review_body

N = 900 + 1
SPEC = f"S{N}"
TASK = f"S{N}-T3"
OTHER_TASK = f"S{N}-T4"


def issue(title, state="open", pr=False):
    out = {"number": 7, "title": title, "state": state}
    if pr:
        out["pull_request"] = {"url": "x"}
    return out


def body(kind, closes="Closes #7", spec=SPEC, task=TASK):
    lines = [f"Kind: {kind}", f"Spec: {spec}, rev 1"]
    if task:
        lines.append(f"Task: {task}")
    return "\n".join(lines + [closes, ""])


def fetcher(answer):
    def fetch(number):
        if isinstance(answer, Exception):
            raise answer
        return answer

    return fetch


class TaskPr(unittest.TestCase):
    def test_s003_ac5_task_pr_closes_its_own_task_issue(self):
        self.assertEqual(judge_issue("task", SPEC, (TASK,), 7, issue(f"{TASK}: the check")), [])

    def test_s003_ac5_other_task_title_fails_and_names_issue(self):
        out = judge_issue("task", SPEC, (TASK,), 7, issue(f"{OTHER_TASK}: other"))
        self.assertEqual(len(out), 1)
        self.assertIn("#7", out[0])
        self.assertIn(f"{TASK}:", out[0])

    def test_s003_ac5_task_id_prefix_needs_the_colon(self):
        self.assertTrue(judge_issue("task", SPEC, (TASK,), 7, issue(f"{TASK} the check")))
        self.assertTrue(judge_issue("task", SPEC, (TASK,), 7, issue(f"{TASK}0: the check")))

    def test_s003_ac5_closed_issue_fails(self):
        out = judge_issue("task", SPEC, (TASK,), 7, issue(f"{TASK}: x", state="closed"))
        self.assertTrue(any("open" in p for p in out))

    def test_s003_ac5_pull_request_fails(self):
        out = judge_issue("task", SPEC, (TASK,), 7, issue(f"{TASK}: x", pr=True))
        self.assertTrue(any("pull request" in p for p in out))

    def test_s003_ac5_missing_title_fails(self):
        self.assertTrue(judge_issue("task", SPEC, (TASK,), 7, {"state": "open"}))

    def test_s003_ac5_every_closes_is_judged(self):
        answers = {7: issue(f"{TASK}: ok"), 8: issue("Unrelated")}
        text = body("task", closes="Closes #7\nCloses #8")
        problems, _ = review_body(text, lambda n: answers[n])
        self.assertEqual(len(problems), 1)
        self.assertIn("#8", problems[0])

    def test_s003_ac5_cross_repo_closes_not_accepted(self):
        text = body("task", closes="Closes o/r#7")
        problems, _ = review_body(text, fetcher(issue(f"{TASK}: ok")))
        self.assertEqual(len(problems), 1)
        self.assertIn("Closes #N", problems[0])

    def test_s003_ac5_task_pr_without_task_line_fails(self):
        problems, _ = review_body(body("task", task=None), fetcher(issue(f"{TASK}: ok")))
        self.assertTrue(any("Task:" in p for p in problems))


class FeaturePr(unittest.TestCase):
    """S003-AC10: a PR that carries several tasks closes the issue of each one, and no other."""

    ANSWERS = {7: issue(f"{TASK}: a"), 8: issue(f"{OTHER_TASK}: b"), 9: issue("Unrelated")}
    BOTH = f"{TASK}, {OTHER_TASK}"

    def problems(self, closes):
        return review_body(body("task", task=self.BOTH, closes=closes), self.ANSWERS.__getitem__)[0]

    def test_s003_ac10_every_task_with_its_own_issue_passes(self):
        self.assertEqual(self.problems("Closes #7\nCloses #8"), [])

    def test_s003_ac10_a_task_without_its_issue_is_named(self):
        for closes in ("Closes #7", "Closes #7, #8"):  # GitHub closes only the first of the second form
            out = self.problems(closes)
            self.assertEqual(len(out), 1, closes)
            self.assertIn(OTHER_TASK, out[0])

    def test_s003_ac10_an_issue_of_no_named_task_is_named(self):
        out = self.problems("Closes #7\nCloses #8\nCloses #9")
        self.assertEqual(len(out), 1)
        self.assertIn("#9", out[0])


class OtherKinds(unittest.TestCase):
    def test_s003_ac6_spec_pr_names_its_spec_issue(self):
        for kind in ("spec", "plan"):
            self.assertEqual(judge_issue(kind, SPEC, (), 7, issue(f"Spec: {SPEC} the thing")), [])
            self.assertEqual(judge_issue(kind, SPEC, (), 7, issue(f"Spec: {SPEC}")), [])

    def test_s003_ac6_spec_pr_closed_issue_is_allowed(self):
        self.assertEqual(judge_issue("spec", SPEC, (), 7, issue(f"Spec: {SPEC} x", state="closed")), [])

    def test_s003_ac6_spec_prefix_boundary(self):
        short = f"S{N // 10}"  # a prefix of SPEC, e.g. S90 against S901
        self.assertTrue(SPEC.startswith(short))
        self.assertEqual(judge_issue("spec", short, (), 7, issue(f"Spec: {short} x")), [])
        self.assertTrue(judge_issue("spec", short, (), 7, issue(f"Spec: {SPEC} x")))
        self.assertTrue(judge_issue("spec", SPEC, (), 7, issue(f"Spec: {SPEC}x")))
        self.assertTrue(judge_issue("spec", SPEC, (), 7, issue(f"Spec: {SPEC}0 x")))
        self.assertTrue(judge_issue("spec", SPEC, (), 7, issue(f"{SPEC} x")))

    def test_s003_ac6_spec_pr_issue_that_is_a_pull_request_fails(self):
        self.assertTrue(judge_issue("spec", SPEC, (), 7, issue(f"Spec: {SPEC} x", pr=True)))

    def test_s003_ac6_bug_fix_needs_an_open_issue(self):
        for kind in ("bug fix", "chore", "no behaviour change"):
            self.assertEqual(judge_issue(kind, SPEC, (), 7, issue("Anything")), [])
            self.assertTrue(judge_issue(kind, SPEC, (), 7, issue("Anything", state="closed")))
            self.assertTrue(judge_issue(kind, SPEC, (), 7, issue("Anything", pr=True)))

    def test_s003_ac6_refs_used_when_no_closes_first_only(self):
        seen = []

        def fetch(n):
            seen.append(n)
            return issue(f"Spec: {SPEC} x")

        text = body("spec", closes="Refs #7\nRefs #9")
        problems, _ = review_body(text, fetch)
        self.assertEqual((problems, seen), ([], [7]))

    def test_s003_ac6_closes_wins_over_refs(self):
        seen = []

        def fetch(n):
            seen.append(n)
            return issue("x", state="open")

        review_body(body("bug fix", closes="Refs #3\nCloses #7"), fetch)
        self.assertEqual(seen, [7])

    def test_s003_ac6_docs_only_pr_without_issue_is_skipped_with_a_note(self):
        def boom(n):
            raise AssertionError("must not fetch")

        problems, notes = review_body("Kind: no behaviour change\nSpec: none\n", boom)
        self.assertEqual(problems, [])
        self.assertEqual(len(notes), 1)
        self.assertIn("skipped", notes[0])


class Unreadable(unittest.TestCase):
    def check(self, exc_or_answer):
        problems, _ = review_body(body("task"), fetcher(exc_or_answer))
        self.assertEqual(len(problems), 1)
        self.assertIn("could not read issue #7", problems[0])

    def test_s003_ac7_raising_fetcher_fails(self):
        self.check(ReadError("connection refused"))
        self.check(OSError("down"))

    def test_s003_ac7_non_object_answer_fails(self):
        self.check([1, 2])

    def urlopen_raising(self, exc):
        return mock.patch.object(cli.urllib.request, "urlopen", side_effect=exc)

    def test_s003_ac7_404_and_500_fail(self):
        for code in (404, 500):
            err = urllib.error.HTTPError("u", code, "m", {}, io.BytesIO(b"{}"))
            with self.urlopen_raising(err), self.assertRaises(ReadError) as ctx:
                github_issue("o/r", None)(7)
            self.assertIn(str(code), str(ctx.exception))

    def test_s003_ac7_network_error_fails(self):
        with self.urlopen_raising(urllib.error.URLError("no route")), self.assertRaises(ReadError):
            github_issue("o/r", "tok")(7)

    def test_s003_ac7_non_json_fails(self):
        resp = mock.MagicMock()
        resp.__enter__.return_value = resp
        resp.status = 200
        resp.read.return_value = b"<html>oops</html>"
        with mock.patch.object(cli.urllib.request, "urlopen", return_value=resp), self.assertRaises(ReadError):
            github_issue("o/r", None)(7)

    def test_s003_ac7_non_200_success_code_fails(self):
        resp = mock.MagicMock()
        resp.__enter__.return_value = resp
        resp.status = 204
        resp.read.return_value = b"{}"
        with mock.patch.object(cli.urllib.request, "urlopen", return_value=resp), self.assertRaises(ReadError):
            github_issue("o/r", None)(7)

    def test_s003_ac7_good_answer_is_returned_with_token_header(self):
        resp = mock.MagicMock()
        resp.__enter__.return_value = resp
        resp.status = 200
        resp.read.return_value = json.dumps(issue("t")).encode()
        with mock.patch.object(cli.urllib.request, "urlopen", return_value=resp) as op:
            self.assertEqual(github_issue("o/r", "tok")(7)["title"], "t")
        req = op.call_args[0][0]
        self.assertEqual(req.full_url, "https://api.github.com/repos/o/r/issues/7")
        self.assertEqual(req.get_header("Authorization"), "Bearer tok")


if __name__ == "__main__":
    unittest.main()
