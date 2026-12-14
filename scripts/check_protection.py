#!/usr/bin/env python3
"""The protection on `main` stays as set (S003-AC1 to AC3). Standard library only.

Reads the rules in force on `main` and each rule set they name, and checks six parts. Any weakening fails and is
named. An answer it cannot read is "protection unknown", never "on". It only reads; it never changes a setting.

    python3 scripts/check_protection.py [--repo owner/name]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass, field

API = "https://api.github.com"
REQUIRED_CHECK = "CI passed"

PARTS = (
    "pull request required",
    '"CI passed" required',
    "force-push refused",
    "deletion refused",
    "rule set active",
    "nobody may bypass",
)


@dataclass
class Verdict:
    parts: dict[str, bool] = field(default_factory=lambda: dict.fromkeys(PARTS, False))
    problems: list[str] = field(default_factory=list)
    unknown: str | None = None


class Unreadable(Exception):
    pass


def _need(obj, key, where):
    if not isinstance(obj, dict) or key not in obj:
        raise Unreadable(f"{where} has no '{key}'")
    return obj[key]


def judge(rules, rulesets) -> Verdict:
    """Pure: `rules` is the parsed rules-in-force list, `rulesets` maps ruleset id to its parsed answer."""
    verdict = Verdict()
    try:
        if not isinstance(rules, list):
            raise Unreadable("the rules answer is not a list")
        if not rules:
            verdict.problems.append("no protection in force on main")
            return verdict
        types = [_need(r, "type", "a rule") for r in rules]
        ids = []
        for r in rules:
            rid = str(_need(r, "ruleset_id", "a rule"))
            if rid not in ids:
                ids.append(rid)
        sets = []
        for rid in ids:
            if rid not in rulesets:
                raise Unreadable(f"rule set {rid} was not read")
            rs = rulesets[rid]
            sets.append((rid, _need(rs, "enforcement", f"rule set {rid}"), _need(rs, "bypass_actors", f"rule set {rid}")))
        contexts = None
        for r in rules:
            if r["type"] == "required_status_checks":
                found = _need(_need(r, "parameters", "the checks rule"), "required_status_checks", "the checks rule")
                contexts = (contexts or []) + [_need(c, "context", "a required check") for c in found]
    except Unreadable as exc:
        return Verdict(unknown=str(exc))

    p = verdict.parts
    p[PARTS[0]] = "pull_request" in types
    if not p[PARTS[0]]:
        verdict.problems.append(f"{PARTS[0]}: no pull request rule in force")
    p[PARTS[1]] = contexts is not None and REQUIRED_CHECK in contexts
    if not p[PARTS[1]]:
        saw = "no required checks rule" if contexts is None else "saw " + (", ".join(contexts) or "no required checks")
        verdict.problems.append(f'{PARTS[1]}: {saw}')
    p[PARTS[2]] = "non_fast_forward" in types
    if not p[PARTS[2]]:
        verdict.problems.append(f"{PARTS[2]}: force-push is allowed (no non_fast_forward rule)")
    p[PARTS[3]] = "deletion" in types
    if not p[PARTS[3]]:
        verdict.problems.append(f"{PARTS[3]}: deletion is allowed (no deletion rule)")
    bad = [f"rule set {rid} is '{enf}'" for rid, enf, _ in sets if enf != "active"]
    p[PARTS[4]] = not bad
    if bad:
        verdict.problems.append(f"{PARTS[4]}: " + "; ".join(bad) + ", not 'active'")
    bad = [f"rule set {rid} lists {len(b) if isinstance(b, list) else b!r} bypass entries"
           for rid, _, b in sets if b != []]
    p[PARTS[5]] = not bad
    if bad:
        verdict.problems.append(f"{PARTS[5]}: " + "; ".join(bad))
    return verdict


def _get_json(fetch, url: str):
    try:
        status, body = fetch(url)
    except Exception as exc:  # any failure to reach GitHub is "unknown", never "on"
        raise Unreadable(f"could not reach GitHub ({exc})") from exc
    if status != 200:
        raise Unreadable(f"GitHub answered {status} for {url}")
    try:
        return json.loads(body)
    except ValueError as exc:
        raise Unreadable(f"GitHub's answer for {url} is not JSON") from exc


def check(fetch, repo: str, public_fetch=None) -> Verdict:
    """Fetch both answers with `fetch(url) -> (status, body_text)`, then judge them.

    The workflow's own token is not an admin, and GitHub leaves `bypass_actors` out of a rule set answered to it (the
    first nightly run, 2026-12-14). The repository is public, so a rule set answered without it is read again with
    `public_fetch` (no token), which does list them. Still missing, or that read fails: unknown, never "on".
    """
    try:
        rules = _get_json(fetch, f"{API}/repos/{repo}/rules/branches/main")
        if not isinstance(rules, list):
            raise Unreadable("the rules answer is not a list")
        rulesets = {}
        for rule in rules:
            rid = str(_need(rule, "ruleset_id", "a rule"))
            if rid not in rulesets:
                url = f"{API}/repos/{repo}/rulesets/{rid}"
                rs = _get_json(fetch, url)
                if isinstance(rs, dict) and "bypass_actors" not in rs and public_fetch is not None:
                    rs = _get_json(public_fetch, url)
                rulesets[rid] = rs
    except Unreadable as exc:
        return Verdict(unknown=str(exc))
    return judge(rules, rulesets)


def github(token: str | None):
    def fetch(url: str):
        req = urllib.request.Request(url)
        if token:
            req.add_unredirected_header("Authorization", f"Bearer {token}")
        req.add_header("Accept", "application/vnd.github+json")
        req.add_header("X-GitHub-Api-Version", "2022-11-28")
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return resp.status, resp.read().decode("utf-8")
        except urllib.error.HTTPError as err:
            return err.code, ""

    return fetch


def main(argv=None, fetch=None, public_fetch=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY") or "frmingest/Mr-Market")
    args = parser.parse_args(argv)
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", args.repo):
        print(f"protection unknown: --repo {args.repo!r} is not owner/name")
        return 1
    if fetch is None:
        fetch, public_fetch = github(os.environ.get("GH_TOKEN")), public_fetch or github(None)
    verdict = check(fetch, args.repo, public_fetch)
    if verdict.unknown:
        print(f"protection unknown: {verdict.unknown}")
        return 1
    for part, on in verdict.parts.items():
        print(f"{part}: {'on' if on else 'OFF'}")
    for problem in verdict.problems:
        print(f"::error::{problem}")
    return 0 if not verdict.problems else 1


if __name__ == "__main__":
    sys.exit(main())
