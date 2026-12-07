#!/usr/bin/env python3
"""A red night reaches the board (S601-AC15). Standard library only.

Opens one GitHub issue labelled `nightly-red`, or adds the run link to the oldest open one: never a second issue.
Uses the REST API with the job's GITHUB_TOKEN (env GH_TOKEN); no other alert.

    python3 scripts/nightly_issue.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.request

LABEL = "nightly-red"
API = "https://api.github.com"
TITLE = "Nightly run is red"


def run_url(env) -> str:
    return f"{env['GITHUB_SERVER_URL']}/{env['GITHUB_REPOSITORY']}/actions/runs/{env['GITHUB_RUN_ID']}"


def sync(http, repo: str, url: str) -> str:
    """Create the issue or comment on the open one; `http(method, url, payload)` returns parsed JSON."""
    found = http("GET", f"{API}/repos/{repo}/issues?labels={LABEL}&state=open&per_page=100")
    open_issues = sorted((i for i in found if "pull_request" not in i), key=lambda i: i["number"])
    body = f"The nightly run is red: {url}"
    if open_issues:
        number = open_issues[0]["number"]
        http("POST", f"{API}/repos/{repo}/issues/{number}/comments", {"body": body})
        return f"commented on #{number}"
    http("POST", f"{API}/repos/{repo}/issues", {"title": TITLE, "body": body, "labels": [LABEL]})
    return "opened a new issue"


def github(token: str):
    def call(method: str, url: str, payload: dict | None = None):
        data = None if payload is None else json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header("Authorization", f"Bearer {token}")
        req.add_header("Accept", "application/vnd.github+json")
        req.add_header("X-GitHub-Api-Version", "2022-11-28")
        with urllib.request.urlopen(req, timeout=30) as resp:  # noqa: S310 (fixed https host)
            return json.loads(resp.read().decode("utf-8") or "null")

    return call


def main() -> int:
    token = os.environ.get("GH_TOKEN")
    if not token:
        print("::error::GH_TOKEN is not set")
        return 1
    print(sync(github(token), os.environ["GITHUB_REPOSITORY"], run_url(os.environ)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
