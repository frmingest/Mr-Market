"""S003-AC1 to AC3: the protection check reads today's answer, names each weakening, never says "on" on a guess."""

from __future__ import annotations

import copy
import io
import json
import sys
import unittest
from contextlib import redirect_stdout
from unittest import mock
from pathlib import Path

sys.path[:0] = [
    str(Path(__file__).resolve().parent),
    str(Path(__file__).resolve().parent.parent),
]
from check_protection import PARTS, check, github, judge, main

TODAY = json.loads((Path(__file__).parent / "fixtures" / "protection" / "today.json").read_text())
RULESET_ID = "28697033"


def today():
    return copy.deepcopy(TODAY["rules"]), copy.deepcopy(TODAY["rulesets"])


def fake_fetch(rules, rulesets, status=200):
    """Answers the two URLs the check reads with the given parsed JSON."""

    def fetch(url: str):
        if url.endswith("/rules/branches/main"):
            return status, json.dumps(rules)
        return status, json.dumps(rulesets[url.rsplit("/", 1)[1]])

    return fetch


class Today(unittest.TestCase):
    def test_s003_ac1_todays_protection_passes_with_six_parts_on(self):
        verdict = judge(*today())
        self.assertEqual(len(PARTS), 6)
        self.assertEqual(list(verdict.parts), list(PARTS))
        self.assertTrue(all(verdict.parts.values()))
        self.assertEqual(verdict.problems, [])
        self.assertIsNone(verdict.unknown)

    def test_s003_ac1_main_prints_each_part_as_on(self):
        rules, rulesets = today()
        out = io.StringIO()
        with redirect_stdout(out):
            code = main(["--repo", "o/r"], fetch=fake_fetch(rules, rulesets))
        self.assertEqual(code, 0)
        for part in PARTS:
            self.assertIn(f"{part}: on", out.getvalue())


class Weakened(unittest.TestCase):
    def assert_names(self, rules, rulesets, part, saw):
        verdict = judge(rules, rulesets)
        self.assertFalse(verdict.parts[part])
        self.assertEqual(sum(1 for v in verdict.parts.values() if not v), 1)
        self.assertTrue(any(part in p and saw in p for p in verdict.problems), verdict.problems)
        self.assertIsNone(verdict.unknown)

    def test_s003_ac2_each_weakening_is_named(self):
        def drop(kind):
            rules, rulesets = today()
            return [r for r in rules if r["type"] != kind], rulesets

        def rename_check():
            rules, rulesets = today()
            for r in rules:
                if r["type"] == "required_status_checks":
                    r["parameters"]["required_status_checks"][0]["context"] = "CI done"
            return rules, rulesets

        def no_checks():
            rules, rulesets = drop("required_status_checks")
            return rules, rulesets

        def evaluate():
            rules, rulesets = today()
            rulesets[RULESET_ID]["enforcement"] = "evaluate"
            return rules, rulesets

        def bypass():
            rules, rulesets = today()
            rulesets[RULESET_ID]["bypass_actors"] = [{"actor_type": "RepositoryRole", "bypass_mode": "always"}]
            return rules, rulesets

        cases = [
            ("no pull request rule", drop("pull_request"), PARTS[0], "no pull request rule"),
            ("CI passed renamed", rename_check(), PARTS[1], "CI done"),
            ("CI passed missing", no_checks(), PARTS[1], "no required checks"),
            ("force-push allowed", drop("non_fast_forward"), PARTS[2], "force-push"),
            ("deletion allowed", drop("deletion"), PARTS[3], "deletion"),
            ("rule set not active", evaluate(), PARTS[4], "evaluate"),
            ("bypass entry added", bypass(), PARTS[5], "bypass"),
        ]
        for name, (rules, rulesets), part, saw in cases:
            with self.subTest(name):
                self.assert_names(rules, rulesets, part, saw)

    def test_s003_ac2_no_rule_in_force_fails_in_plain_words(self):
        verdict = judge([], {})
        self.assertIsNone(verdict.unknown)
        self.assertEqual(verdict.problems, ["no protection in force on main"])
        self.assertFalse(any(verdict.parts.values()))

    def test_s003_ac2_main_exits_1_with_the_problem(self):
        out = io.StringIO()
        with redirect_stdout(out):
            code = main(["--repo", "o/r"], fetch=fake_fetch([], {}))
        self.assertEqual(code, 1)
        self.assertIn("no protection in force on main", out.getvalue())


class Unknown(unittest.TestCase):
    def run_main(self, fetch):
        out = io.StringIO()
        with redirect_stdout(out):
            code = main(["--repo", "o/r"], fetch=fetch)
        return code, out.getvalue()

    def assert_unknown(self, fetch):
        code, text = self.run_main(fetch)
        self.assertEqual(code, 1)
        self.assertTrue(text.splitlines()[0].startswith("protection unknown: "), text)
        self.assertNotIn(": on", text)

    def test_s003_ac3_unreadable_answer_is_unknown_never_on(self):
        rules, rulesets = today()
        no_bypass = copy.deepcopy(rulesets)
        del no_bypass[RULESET_ID]["bypass_actors"]

        def raising(url):
            raise OSError("offline")

        def server_error(url):
            return 500, "oops"

        def not_json(url):
            return 200, "<html>"

        def ruleset_fails(url):
            return fake_fetch(rules, rulesets)(url) if url.endswith("main") else (404, "{}")

        cases = {
            "raising fetcher": raising,
            "500": server_error,
            "non-JSON": not_json,
            "rule set answer fails": ruleset_fails,
            "missing bypass_actors": fake_fetch(rules, no_bypass),
            "rules not a list": lambda url: (200, '{"message": "Not Found"}'),
        }
        for name, fetch in cases.items():
            with self.subTest(name):
                self.assert_unknown(fetch)

    def test_s003_ac3_missing_keys_in_judge_are_unknown(self):
        rules, rulesets = today()
        del rulesets[RULESET_ID]["enforcement"]
        self.assertIsNotNone(judge(rules, rulesets).unknown)
        rules, _ = today()
        self.assertIsNotNone(judge(rules, {}).unknown)
        self.assertIsNotNone(judge([{"no_type": 1}], {}).unknown)

    def test_s003_ac3_check_reports_reason(self):
        def raising(url):
            raise OSError("offline")

        self.assertIn("offline", check(raising, "o/r").unknown)


class TokenHidesBypass(unittest.TestCase):
    """The workflow token's answer has no `bypass_actors`; the public read without a token decides."""

    def setUp(self):
        self.rules, self.rulesets = today()
        self.hidden = copy.deepcopy(self.rulesets)
        del self.hidden[RULESET_ID]["bypass_actors"]

    def run_main(self, public_fetch):
        out = io.StringIO()
        with redirect_stdout(out):
            code = main(["--repo", "o/r"], fetch=fake_fetch(self.rules, self.hidden), public_fetch=public_fetch)
        return code, out.getvalue()

    def test_s003_ac1_public_read_with_no_bypass_passes(self):
        code, text = self.run_main(fake_fetch(self.rules, self.rulesets))
        self.assertEqual(code, 0, text)
        self.assertIn(f"{PARTS[5]}: on", text)

    def test_s003_ac2_public_read_names_a_bypass_entry(self):
        added = copy.deepcopy(self.rulesets)
        added[RULESET_ID]["bypass_actors"] = [{"actor_type": "RepositoryRole", "bypass_mode": "always"}]
        code, text = self.run_main(fake_fetch(self.rules, added))
        self.assertEqual(code, 1)
        self.assertIn(f"{PARTS[5]}: OFF", text)
        self.assertIn("1 bypass entries", text)

    def test_s003_ac3_public_read_missing_or_failing_is_unknown(self):
        cases = {
            "public answer also hides it": fake_fetch(self.rules, self.hidden),
            "public answer 404": lambda url: (404, "{}"),
        }
        for name, public in cases.items():
            with self.subTest(name):
                code, text = self.run_main(public)
                self.assertEqual(code, 1)
                self.assertTrue(text.startswith("protection unknown: "), text)
                self.assertNotIn(": on", text)

    def test_s003_ac1_second_read_sends_no_key(self):
        sent = []

        class Answer(io.BytesIO):
            status = 200

        def fake_urlopen(req, timeout):
            sent.append(req.get_header("Authorization") or req.unredirected_hdrs.get("Authorization"))
            return Answer(b"{}")

        with mock.patch("check_protection.urllib.request.urlopen", fake_urlopen):
            github("t0ken")("https://api.github.com/x")
            github(None)("https://api.github.com/x")
        self.assertEqual(sent, ["Bearer t0ken", None])

    def test_s003_ac1_token_answer_with_bypass_is_not_read_again(self):
        def must_not_run(url):
            raise AssertionError(f"public read of {url}")

        out = io.StringIO()
        with redirect_stdout(out):
            code = main(["--repo", "o/r"], fetch=fake_fetch(self.rules, self.rulesets), public_fetch=must_not_run)
        self.assertEqual(code, 0, out.getvalue())


if __name__ == "__main__":
    unittest.main()
