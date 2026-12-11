#!/usr/bin/env python3
"""The spec checker (S701): the spec files a change touches meet the Definition of Ready. Standard library only.

What it judges
- Changed files: `specs/NNN-slug/specification.md`, `plan.md` and `tasks.md` that differ from the merge base with
  `--base` (default `origin/main`), in the working tree, added or edited (a deleted file is not judged). `--all`
  judges every spec folder's files as if changed (for `/verify` and by hand). A new untracked file needs `git add`.
- Word budget (S701-AC1): a changed specification.md or plan.md holds at most 1,500 words, counted as `wc -w`.
- Criteria (S701-AC2): in a changed specification.md every `###` heading under "## Acceptance criteria" starts with
  an ID `SNNN-ACn` carrying the folder's number, no ID heads two criteria, and a live criterion has lines starting
  `- **Given**`, `- **When**` and `- **Then**`. A retired one (the coverage check's rule) needs none.
- Leftovers (S701-AC3): no changed file holds a line or table row labelled "Status" (rule 10, D-061), an HTML
  comment left from the template, or the template's placeholder spec number.
- Folders (S701-AC6), always over the whole `specs/` folder: every folder but `_templates` is named `NNN-slug` in
  lower case, no two share a number, each holds specification.md, and no name ends in `-vN` or `copy`.

Output (S701-AC7): one line per failure, `path:line: what is wrong. What to do.`, then exit 1; on a pass one line
naming how many files were judged, exit 0. Exit 2 when the base cannot be read: never a pass on an empty list.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
# One retired rule, shared with the coverage check (plan decision 4).
from check_ac_coverage import AC_DEF, RETIRED_TITLE

WORD_LIMIT = 1500
SPEC_FILES = ("specification.md", "plan.md", "tasks.md")
BUDGETED = ("specification.md", "plan.md")
CHANGED_PATH = re.compile(r"^specs/(\d{3}-[^/]+)/(specification|plan|tasks)\.md$")
FOLDER_NAME = re.compile(r"^\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$")
COPY_NAME = re.compile(r"(?:-v\d+|copy)$", re.IGNORECASE)
STATUS_LINE = re.compile(r"^\s*(\|\s*)?\**Status\**\s*[:|]")  # case-sensitive: a label, not the word in prose
PLACEHOLDER = re.compile(r"(?<![A-Za-z0-9])S000(?![0-9])")
CRITERIA_SECTION = "## Acceptance criteria"
GIVEN_WHEN_THEN = ("Given", "When", "Then")


@dataclass
class Result:
    failures: list[str] = field(default_factory=list)
    judged: int = 0

    def fail(self, path: str, line: int | None, what: str, fix: str) -> None:
        where = f"{path}:{line}" if line else path
        self.failures.append(f"{where}: {what}. {fix}.")


class BaseError(Exception):
    """The base branch cannot be read."""


def git(root: Path, *args: str) -> str:
    out = subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, check=False, timeout=60)
    if out.returncode != 0:
        raise BaseError(out.stderr.strip() or f"git {' '.join(args)} failed")
    return out.stdout


def changed_files(root: Path, base: str) -> list[str]:
    """Spec files that differ from the merge base with `base` (working tree included), not deleted."""
    try:
        merge_base = git(root, "merge-base", base, "HEAD").strip()
        names = git(root, "diff", "--name-only", "--diff-filter=d", merge_base, "--", "specs/").splitlines()
    except (BaseError, OSError, subprocess.TimeoutExpired) as err:
        raise BaseError(f"cannot read the base '{base}': {err}") from err
    return sorted(n for n in names if CHANGED_PATH.match(n))


def all_files(root: Path) -> list[str]:
    specs = root / "specs"
    found = []
    for folder in sorted(p for p in specs.iterdir() if p.is_dir()) if specs.is_dir() else []:
        for name in SPEC_FILES:
            rel = f"specs/{folder.name}/{name}"
            if CHANGED_PATH.match(rel) and (folder / name).is_file():
                found.append(rel)
    return found


def read_text(root: Path, rel: str, result: Result) -> str | None:
    try:
        return (root / rel).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as err:
        result.fail(rel, None, f"cannot be read as UTF-8 text ({type(err).__name__})", "Save it as plain UTF-8 text")
        return None


def check_budget(rel: str, text: str, result: Result) -> None:
    words = len(text.split())
    if words > WORD_LIMIT:
        result.fail(rel, None, f"has {words:,} words, over the {WORD_LIMIT:,}-word limit",
                    f"Cut {words - WORD_LIMIT:,} words, or split the spec in two")


def check_leftovers(rel: str, lines: list[str], result: Result) -> None:
    for n, line in enumerate(lines, 1):
        if STATUS_LINE.match(line):
            result.fail(rel, n, "carries a status line", "Delete it: status lives on the board (rule 10, D-061)")
        if "<!--" in line:
            result.fail(rel, n, "holds an HTML comment left from the template", "Write the section and delete the comment")
        if PLACEHOLDER.search(line):
            result.fail(rel, n, "holds the template's placeholder spec number", "Use this folder's spec number")


def check_criteria(rel: str, number: str, lines: list[str], result: Result) -> None:
    in_section, seen = False, {}
    heads: list[tuple[int, str, bool]] = []  # (line, id, live)
    for n, line in enumerate(lines, 1):
        if line.startswith("## "):
            in_section = line.strip() == CRITERIA_SECTION
            continue
        if not in_section or not line.startswith("### "):
            continue
        d = AC_DEF.match(line)
        if not d:
            result.fail(rel, n, "has a criterion heading without an ID", f"Start it with S{number}-ACn")
            continue
        ac = f"S{d.group(2)}-AC{int(d.group(3))}"
        if d.group(2) != number:
            result.fail(rel, n, f"names {ac} in the folder of spec {number}", f"Number it S{number}-ACn")
        if ac in seen:
            result.fail(rel, n, f"heads two criteria with {ac} (first on line {seen[ac]})", "Give the new one a new ID")
            continue
        seen[ac] = n
        heads.append((n, ac, not RETIRED_TITLE.match(line[d.end():])))
    for n, ac, live in heads:
        if not live:
            continue
        block = []
        for line in lines[n:]:
            if line.startswith(("### ", "## ")):
                break
            block.append(line.strip())
        missing = [w for w in GIVEN_WHEN_THEN if not any(b.startswith(f"- **{w}**") for b in block)]
        if missing:
            result.fail(rel, n, f"{ac} has no {', no '.join(missing)} line",
                        "Add lines starting - **Given**, - **When** and - **Then**, or retire it")


def check_folders(root: Path, result: Result) -> None:
    specs = root / "specs"
    if not specs.is_dir():
        return
    numbers: dict[str, str] = {}
    for path in sorted(specs.rglob("*")):
        rel = path.relative_to(root).as_posix()
        stem = path.name if path.is_dir() else path.stem
        if COPY_NAME.search(stem):
            result.fail(rel, None, "is a copy of another file or folder", "Edit the original and add a Revisions row; git keeps the history")
    for folder in sorted(p for p in specs.iterdir() if p.is_dir()):
        name, rel = folder.name, f"specs/{folder.name}"
        if name == "_templates":
            continue
        if not FOLDER_NAME.match(name):
            result.fail(rel, None, "is not named NNN-slug in lower case", "Rename it, for example 701-spec-checker")
            continue
        number = name[:3]
        if number in numbers:
            result.fail(rel, None, f"shares the number {number} with {numbers[number]}", "Give one of them a free number")
        numbers.setdefault(number, rel)
        if not (folder / "specification.md").is_file():
            result.fail(rel, None, "has no specification.md", "Write the spec first, or delete the folder")


def check(root: Path, base: str = "origin/main", every: bool = False) -> Result:
    """Judge the changed (or, with `every`, all) spec files and the folders. Raises BaseError if the base is unreadable."""
    result = Result()
    files = all_files(root) if every else changed_files(root, base)
    for rel in files:
        result.judged += 1
        text = read_text(root, rel, result)
        if text is None:
            continue
        m = CHANGED_PATH.match(rel)
        if m is None:  # both lists only hold matching paths
            continue
        folder, kind = m.group(1), m.group(2) + ".md"
        lines = text.splitlines()
        if kind in BUDGETED:
            check_budget(rel, text, result)
        check_leftovers(rel, lines, result)
        if kind == "specification.md":
            check_criteria(rel, folder[:3], lines, result)
    check_folders(root, result)
    return result


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--base", default="origin/main", help="compare with this ref (default origin/main)")
    ap.add_argument("--all", action="store_true", help="judge every spec folder, not only changed files")
    ap.add_argument("--root", default=".", help="the repository root (default: the current folder)")
    args = ap.parse_args(argv)
    try:
        result = check(Path(args.root), args.base, args.all)
    except BaseError as err:
        print(f"Spec check: {err}. Fetch the base branch (fetch-depth 0 in CI) and run again.")
        return 2
    for line in result.failures:
        print(line)
    if result.failures:
        print(f"Spec check: {len(result.failures)} problem(s) in {result.judged} spec file(s) judged.")
        return 1
    print(f"Spec check: pass, {result.judged} spec file(s) judged.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
