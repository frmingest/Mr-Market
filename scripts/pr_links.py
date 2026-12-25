#!/usr/bin/env python3
"""Check a task PR's links to its spec (S001-AC7, AC13, AC14; several tasks: S003-AC10). Standard library only.

A task PR must:
  * name `Spec: S101, rev N` and `Task: S101-T3` (or `Task: S101-T3, S101-T4`), all of that spec (AC7);
  * name the rev that is the newest row of the spec's Revisions table on main (AC13);
  * tick the box of every task it names in tasks.md, in the same PR (AC14).

`spec-checker` applies this at review; CI's PR check (check_pr.py) judges the template and the spec link. The pure functions take text. Only `run` reads files and
git: the spec comes from the base branch (main), tasks.md from the working tree, because the tick is part of the PR.

    python3 scripts/pr_links.py --body-file /abs/path/body.md [--base origin/main]
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path
from typing import NamedTuple

ROOT = Path(__file__).resolve().parent.parent


class Links(NamedTuple):
    spec: str | None  # "S001"
    rev: int | None  # 2
    tasks: tuple[str, ...]  # ("S001-T3",), or every task of the feature


def parse_links(body: str) -> Links:
    """The spec, its rev and every task a PR body names. Missing, or written as 'none', is None or ()."""
    spec = re.search(
        r"^Spec:\s*(S\d{3})\b(?:\s*,\s*rev\s+(\d+))?", body, flags=re.MULTILINE
    )
    lines = re.findall(r"^Task:(.*)$", body, flags=re.MULTILINE)
    tasks = re.findall(r"\bS\d{3}-T\d+\b", " ".join(lines))
    return Links(
        spec.group(1) if spec else None,
        int(spec.group(2)) if spec and spec.group(2) else None,
        tuple(dict.fromkeys(tasks)),
    )


def newest_rev(spec_text: str) -> int | None:
    """The highest rev in the spec's `## Revisions` table, or None when there is no row."""
    section = re.split(
        r"^##\s+Revisions\s*$", spec_text, maxsplit=1, flags=re.MULTILINE
    )
    if len(section) < 2:
        return None
    rows = re.findall(
        r"^\|\s*(\d+)\s*\|", section[1].split("\n## ", 1)[0], flags=re.MULTILINE
    )
    return max(int(r) for r in rows) if rows else None


def task_ticked(tasks_text: str, task: str) -> bool | None:
    """True if the task's box is ticked, False if open, None if tasks.md has no such task."""
    found = re.search(
        rf"^\s*[-*]\s*\[([ xX])\]\s+{re.escape(task)}\b", tasks_text, flags=re.MULTILINE
    )
    return None if not found else found.group(1) in "xX"


def check_links(body: str, spec_text: str, tasks_text: str) -> list[str]:
    """Problems with the PR's links; an empty list passes."""
    links = parse_links(body)
    errors: list[str] = []
    if not links.spec or links.rev is None:
        errors.append("the body names no 'Spec: S101, rev N' line")
    if not links.tasks:
        errors.append("the body names no 'Task: S101-T3' line")
    if errors:
        return errors
    assert links.spec and links.rev is not None
    newest = newest_rev(spec_text)
    if newest is None:
        errors.append(f"{links.spec} has no row in its Revisions table on main")
    elif links.rev != newest:
        errors.append(
            f"the PR names rev {links.rev}; the newest Revisions row on main is rev {newest}"
        )
    for task in links.tasks:
        if not task.startswith(f"{links.spec}-"):
            errors.append(f"{task} does not belong to {links.spec}")
        ticked = task_ticked(tasks_text, task)
        if ticked is None:
            errors.append(f"{task} is not a task in tasks.md")
        elif not ticked:
            errors.append(
                f"a task PR ticks its own box: {task} is still open in tasks.md"
            )
    return errors


def _git_show(root: Path, ref: str, path: str) -> str | None:
    done = subprocess.run(
        ["git", "show", f"{ref}:{path}"],
        cwd=root,
        capture_output=True,
        text=True,
        check=False,
    )
    return done.stdout if done.returncode == 0 else None


def run(body_file: str, root: str, base: str | None) -> list[str]:
    """Read the body, the spec (from `base` when it has the file, else the working tree) and tasks.md."""
    try:
        body = Path(body_file).read_text(encoding="utf-8")
    except OSError:
        return ["could not read the PR body file"]
    links = parse_links(body)
    if not links.spec:
        return check_links(body, "", "")
    base_root = Path(root)
    folders = (
        sorted((base_root / "specs").glob(f"{links.spec[1:]}-*"))
        if (base_root / "specs").is_dir()
        else []
    )
    if not folders:
        return [f"{links.spec} has no folder specs/{links.spec[1:]}-<slug>/"]
    rel = f"specs/{folders[0].name}"
    if base:
        spec_text = _git_show(base_root, base, f"{rel}/specification.md")
        if spec_text is None:
            unknown = "so the newest rev is unknown"
            return [f"could not read {rel}/specification.md from {base}, {unknown}"]
    else:  # no base given: read the working tree (tests, or a checkout with no git)
        spec_path = base_root / rel / "specification.md"
        spec_text = spec_path.read_text(encoding="utf-8") if spec_path.is_file() else ""
    tasks_path = base_root / rel / "tasks.md"
    tasks_text = tasks_path.read_text(encoding="utf-8") if tasks_path.is_file() else ""
    return check_links(body, spec_text, tasks_text)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--body-file", required=True, help="the PR body, as an absolute file path"
    )
    parser.add_argument("--root", default=str(ROOT))
    parser.add_argument(
        "--base",
        default="origin/main",
        help="where the spec's Revisions table is read from",
    )
    args = parser.parse_args(argv)
    errors = run(args.body_file, args.root, args.base)
    print("\n".join(f"- {e}" for e in errors) or "PR links: pass")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
