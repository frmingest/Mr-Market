#!/usr/bin/env python3
"""The issue a PR closes is the right one (S003-AC5, AC6, AC7, AC10). Standard library only.

    python3 scripts/check_linked_issue.py --body-file /tmp/body.md [--repo owner/name]

Reads the PR body, finds every `Closes #N` (with none, the first `Refs #N`) and fetches each issue from
GitHub's REST API (GH_TOKEN as bearer when set). Rules (plan decisions 6 to 8):
  * task PR: issue open, not a pull request, title starts with `<Task ID>:` of a task the PR names; every named
    task has its own issue closed (AC10);
  * spec or plan PR: not a pull request, title starts with `Spec: <Spec ID>` then a space or the end
    (open or closed: a revision may refer to a closed Spec issue);
  * any other kind: issue exists, is open, is not a pull request.
`Closes owner/repo#N` is not accepted. Any network error, 404, other non-200 answer or non-JSON body fails with
"could not read issue #N: <reason>"; it never passes on a guess.

Skip rule: a body that names no issue (no `Closes #N`, no `Refs #N`) is skipped with a one-line note, exit 0.
This script has no changed-file list in CI, so it cannot tell "docs-only" from "forgot the issue"; it does not
need to: scripts/check_pr.py (the hook, run in the same CI job) already fails every non-docs PR with no issue,
so failing here too would only double the message. The regexes below are copied, not imported, from
.claude/hooks/check_pr.py (that file is a hook script, not a module on the path; the two stay small).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request

API = "https://api.github.com"
KINDS = ("spec", "plan", "task", "bug fix", "no behaviour change", "chore")  # as in check_pr.py


class ReadError(Exception):
    """The issue could not be read; the message says why."""


def judge_issue(kind, spec, tasks, number, issue) -> list[str]:
    """Problems with issue `number` for this PR kind; an empty list passes. `issue` is GitHub's parsed answer."""
    who = f"issue #{number}"
    if not isinstance(issue, dict):
        return [f"{who}: GitHub's answer is not an issue"]
    problems = []
    title = issue.get("title")
    title = title if isinstance(title, str) else ""
    if "pull_request" in issue:
        problems.append(f"{who} is a pull request, not an issue")
    if kind in ("spec", "plan"):
        want = f"Spec: {spec}"
        if not (title == want or title.startswith(want + " ")):
            problems.append(f"{who} is titled '{title}'; a {kind} PR needs a title starting '{want} ' or equal to it")
        return problems
    if issue.get("state") != "open":
        problems.append(f"{who} is not open (state: {issue.get('state')!r})")
    if kind == "task" and not any(title.startswith(f"{t}:") for t in tasks):
        want = " or ".join(f"'{t}:'" for t in tasks)
        problems.append(f"{who} is titled '{title}'; a task PR needs a title starting {want}")
    return problems


def parse_kind(body: str) -> str:
    m = re.search(r"^Kind:\s*(.+?)\s*$", body, flags=re.MULTILINE | re.IGNORECASE)
    kind = m.group(1).lower() if m else ""
    return next((k for k in KINDS if kind.startswith(k)), "")


def review_body(body: str, fetch) -> tuple[list[str], list[str]]:
    """(problems, notes) for a PR body. `fetch(number)` returns the issue's parsed JSON or raises."""
    body = body or ""
    kind = parse_kind(body)
    spec_m = re.search(r"^Spec:\s*(S\d{3})\b", body, flags=re.MULTILINE)
    spec = spec_m.group(1) if spec_m else None
    task_lines = " ".join(re.findall(r"^Task:(.*)$", body, flags=re.MULTILINE))
    tasks = tuple(dict.fromkeys(re.findall(r"\bS\d{3}-T\d+\b", task_lines)))
    problems: list[str] = []
    if re.search(r"\bCloses\s+[\w.-]+/[\w.-]+#\d+", body):
        problems.append("'Closes owner/repo#N' is not accepted; write 'Closes #N'")
    numbers = [int(n) for n in re.findall(r"\bCloses #(\d+)", body)]
    if not numbers:
        refs = re.search(r"\bRefs #(\d+)", body)
        numbers = [int(refs.group(1))] if refs else []
    if not numbers:
        if problems:
            return problems, []
        return [], ["linked-issue check skipped: the PR names no issue (docs-only; check_pr.py fails any other)"]
    if kind == "task" and not tasks:
        problems.append("a task PR names its task ('Task: S101-T3') so its issue title can be checked")
        return problems, []
    if kind in ("spec", "plan") and not spec:
        problems.append(f"a {kind} PR names its spec ('Spec: S101') so its issue title can be checked")
        return problems, []
    titles = []
    for n in dict.fromkeys(numbers):
        try:
            issue = fetch(n)
        except (ReadError, OSError, ValueError) as exc:
            problems.append(f"could not read issue #{n}: {exc}")
            continue
        if not isinstance(issue, dict):
            problems.append(f"could not read issue #{n}: GitHub's answer is not an object")
            continue
        problems += judge_issue(kind, spec, tasks, n, issue)
        titles.append(str(issue.get("title")))
    if kind == "task" and not problems:
        problems += [
            f"no issue closed for {t}: add 'Closes #N' for its Task issue"
            for t in tasks
            if not any(title.startswith(f"{t}:") for title in titles)
        ]
    return problems, []


def github_issue(repo: str, token: str | None):
    """A fetcher for `repo`: fetch(number) -> parsed JSON, or raises ReadError."""

    def fetch(number: int):
        req = urllib.request.Request(f"{API}/repos/{repo}/issues/{number}")
        req.add_header("Accept", "application/vnd.github+json")
        req.add_header("X-GitHub-Api-Version", "2022-11-28")
        if token:
            req.add_unredirected_header("Authorization", f"Bearer {token}")
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                status = getattr(resp, "status", 200)
                raw = resp.read()
        except urllib.error.HTTPError as exc:
            raise ReadError(f"GitHub answered HTTP {exc.code}") from exc
        except (urllib.error.URLError, OSError, TimeoutError) as exc:
            raise ReadError(f"network error: {getattr(exc, 'reason', exc)}") from exc
        if status != 200:
            raise ReadError(f"GitHub answered HTTP {status}")
        try:
            return json.loads(raw.decode("utf-8"))
        except ValueError as exc:
            raise ReadError("GitHub's answer is not JSON") from exc

    return fetch


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--body-file", required=True)
    ap.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY") or "frmingest/Mr-Market")
    args = ap.parse_args(argv)
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", args.repo):
        print(f"- --repo {args.repo!r} is not owner/name")
        return 1
    try:
        with open(args.body_file, encoding="utf-8") as fh:
            body = fh.read()
    except OSError as exc:
        print(f"- could not read the PR body file: {exc}")
        return 1
    problems, notes = review_body(body, github_issue(args.repo, os.environ.get("GH_TOKEN")))
    for line in notes:
        print(line)
    for p in problems:
        print(f"- {p}")
    if problems:
        return 1
    if not notes:
        print("linked-issue check: pass")
    return 0


if __name__ == "__main__":
    sys.exit(main())
