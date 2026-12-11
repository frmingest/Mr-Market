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
- Sections and tables (S701-AC4): a changed specification.md has every template section; each row of the first
  table under "States that are easy to forget" and "Checks every spec answers" has an answer; "Spec issue" names #N.
- Tasks (S701-AC5): when a folder's specification.md or tasks.md changes and it has a tasks.md, every live criterion
  is named on a task line (`- [ ] S701-T1 ...` or `- [x] T1 ...`) or in the first table under "## AC coverage";
  an ID on a task line is defined by its own spec (retired is fine); task IDs are unique; at most 12 tasks; and a
  plan.md stands beside it.
- Folders (S701-AC6), always over the whole `specs/` folder: every folder but `_templates` is named `NNN-slug` in
  lower case, no two share a number, each holds specification.md, and no name ends in `-vN` or `copy`.

Report (S701-AC8): `--summary FILE` appends one Markdown row per spec folder (spec words, plan words, task lines, open
rows in the Clarifications log), failures listed above it. An over-budget count reads "N (over)" and open rows read
"N open"; the report alone never fails the run.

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
REQUIRED_SECTIONS = ("In plain words", "User stories", "Acceptance criteria", "States that are easy to forget",
                     "Constraints", "Checks every spec answers", "Out of scope", "Clarifications log", "Revisions")
ANSWERED_TABLES = ("States that are easy to forget", "Checks every spec answers")
TASK_LINE = re.compile(r"^\s*[-*]\s*\[[ xX]\]\s*(?:\*\*)?(?:S\d{3}-)?T(\d+)\b")
AC_ANY = re.compile(r"(?<![A-Za-z0-9])S(\d{3})-AC(\d+)(?![0-9])")
TASK_LIMIT = 12
SPEC_DIR = re.compile(r"^\d{3}-")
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


def sections(lines: list[str]) -> dict[str, list[tuple[int, str]]]:
    """`## ` heading text to its numbered lines, up to the next `## ` heading."""
    out: dict[str, list[tuple[int, str]]] = {}
    current: list[tuple[int, str]] | None = None
    for n, line in enumerate(lines, 1):
        if line.startswith("## "):
            current = out.setdefault(line[3:].strip(), [])
        elif current is not None:
            current.append((n, line))
    return out


def find_section(found: dict[str, list[tuple[int, str]]], name: str) -> list[tuple[int, str]] | None:
    for heading, body in found.items():
        if heading == name or heading.startswith((name + " ", name + ":")):
            return body
    return None


def first_table(body: list[tuple[int, str]]) -> list[tuple[int, list[str]]]:
    """Rows of the first Markdown table in a section, without its header and rule rows."""
    rows: list[tuple[int, list[str]]] = []
    for n, line in body:
        if line.lstrip().startswith("|"):
            rows.append((n, [c.strip() for c in line.strip().strip("|").split("|")]))
        elif rows:
            break
    return [r for r in rows[1:] if not all(set(c) <= set("-: ") for c in r[1])]


def check_sections(rel: str, lines: list[str], result: Result) -> None:
    found = sections(lines)
    for name in REQUIRED_SECTIONS:
        if find_section(found, name) is None:
            result.fail(rel, None, f'has no "## {name}" section', "Add it from specs/_templates/specification.md")
    for name in ANSWERED_TABLES:
        for n, cells in first_table(find_section(found, name) or []):
            if len(cells) < 2 or not cells[1].strip():
                result.fail(rel, n, f'the "{cells[0]}" row has no answer', "Answer it, or write why it does not apply")
    issue = [(n, line) for n, line in enumerate(lines, 1) if re.match(r"^\s*\|\s*Spec issue\s*\|", line)]
    if not issue or not re.search(r"#\d+", issue[0][1].split("|", 2)[2]):
        result.fail(rel, issue[0][0] if issue else None, 'the "Spec issue" row names no issue number',
                    "Open the Spec issue first and write #N")


def criteria(text: str) -> dict[str, bool]:
    """Every criterion the spec defines (the coverage check's rule), and whether it is live."""
    out: dict[str, bool] = {}
    for line in text.splitlines():
        d = AC_DEF.match(line)
        if d:
            out.setdefault(f"S{d.group(2)}-AC{int(d.group(3))}", not RETIRED_TITLE.match(line[d.end():]))
    return out


def spec_criteria(root: Path, number: str) -> dict[str, bool]:
    for folder in sorted((root / "specs").glob(f"{number}-*")):
        try:
            return criteria((folder / "specification.md").read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError):
            return {}
    return {}


def check_tasks(root: Path, folder: str, result: Result) -> None:
    rel, base = f"specs/{folder}/tasks.md", root / "specs" / folder
    try:
        lines = (base / "tasks.md").read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeDecodeError):
        return  # read_text already failed it when it changed
    if not (base / "plan.md").is_file():
        result.fail(rel, None, "has no plan.md beside it", "Write the plan first: the tasks come from it")
    own = spec_criteria(root, folder[:3])
    known: dict[str, dict[str, bool]] = {folder[:3]: own}
    covered: set[str] = set()
    ids: dict[int, int] = {}
    for n, line in enumerate(lines, 1):
        t = TASK_LINE.match(line)
        if not t:
            continue
        task = int(t.group(1))
        if task in ids:
            result.fail(rel, n, f"uses task ID T{task} twice (first on line {ids[task]})", "Give the new task the next free ID")
        ids.setdefault(task, n)
        for spec, number in AC_ANY.findall(line):
            ac = f"S{spec}-AC{int(number)}"
            covered.add(ac)
            if spec not in known:
                known[spec] = spec_criteria(root, spec)
            if ac not in known[spec]:
                result.fail(rel, n, f"names {ac}, which no spec defines", "Fix the ID, or add the criterion to its spec")
    if len(ids) > TASK_LIMIT:
        result.fail(rel, None, f"has {len(ids)} tasks, over the limit of {TASK_LIMIT}", "Split the spec in two")
    for _, cells in first_table(find_section(sections(lines), "AC coverage") or []):
        covered.update(f"S{s}-AC{int(a)}" for s, a in AC_ANY.findall(cells[0]))
    for ac, live in own.items():
        if live and ac not in covered:
            result.fail(rel, None, f"{ac} has no task", "Name it on a task line or in the AC coverage table")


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
    tasks_checked: set[str] = set()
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
            check_sections(rel, lines, result)
        if kind in ("specification.md", "tasks.md") and folder not in tasks_checked:
            tasks_checked.add(folder)
            if (root / "specs" / folder / "tasks.md").is_file():
                check_tasks(root, folder, result)
    check_folders(root, result)
    return result


def count_tasks(lines: list[str]) -> int:
    return len({int(t.group(1)) for t in map(TASK_LINE.match, lines) if t})


def open_rows(lines: list[str]) -> int:
    """Clarifications log rows with a question whose "Answered by" cell is empty or starts with "open"."""
    body = find_section(sections(lines), "Clarifications log") or []
    header = next(([c.strip().lower() for c in line.strip().strip("|").split("|")] for _, line in body
                   if line.lstrip().startswith("|")), [])
    if "answered by" not in header:
        return 0
    who = header.index("answered by")
    ask = header.index("question") if "question" in header else None
    count = 0
    for _, cells in first_table(body):
        if ask is not None and (len(cells) <= ask or not cells[ask]):
            continue
        answer = cells[who] if len(cells) > who else ""
        if not answer or answer.lower().startswith("open"):
            count += 1
    return count


def quiet_read(path: Path) -> str | None:
    try:
        return path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return None


def words_cell(text: str | None) -> str:
    if text is None:
        return "none"
    n = len(text.split())
    return f"{n:,} (over)" if n > WORD_LIMIT else f"{n:,}"


def report(root: Path, result: Result) -> str:
    """The size table for the run summary (S701-AC8): every spec folder, never a pass or fail of its own."""
    out = ["### Spec sizes (S701)", ""]
    if result.failures:
        out += ["Problems:", "", *[f"- {line}" for line in result.failures], ""]
    out += ["| Spec | Spec words | Plan words | Task lines | Open questions |", "|---|---|---|---|---|"]
    specs = root / "specs"
    for folder in sorted(p for p in specs.iterdir() if p.is_dir() and SPEC_DIR.match(p.name)) if specs.is_dir() else []:
        texts = {name: quiet_read(folder / name) for name in SPEC_FILES}
        spec_lines = (texts["specification.md"] or "").splitlines()
        tasks = texts["tasks.md"]
        opened = open_rows(spec_lines)
        out.append(f"| {folder.name} | {words_cell(texts['specification.md'])} | {words_cell(texts['plan.md'])} | "
                   f"{count_tasks(tasks.splitlines()) if tasks is not None else 'none'} | "
                   f"{f'{opened} open' if opened else '0'} |")
    return "\n".join(out) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--base", default="origin/main", help="compare with this ref (default origin/main)")
    ap.add_argument("--all", action="store_true", help="judge every spec folder, not only changed files")
    ap.add_argument("--root", default=".", help="the repository root (default: the current folder)")
    ap.add_argument("--summary", help="append the size table to this file (CI: $GITHUB_STEP_SUMMARY)")
    args = ap.parse_args(argv)
    try:
        result = check(Path(args.root), args.base, args.all)
    except BaseError as err:
        print(f"Spec check: {err}. Fetch the base branch (fetch-depth 0 in CI) and run again.")
        return 2
    if args.summary:
        with open(args.summary, "a", encoding="utf-8") as fh:
            fh.write(report(Path(args.root), result))
    for line in result.failures:
        print(line)
    if result.failures:
        print(f"Spec check: {len(result.failures)} problem(s) in {result.judged} spec file(s) judged.")
        return 1
    print(f"Spec check: pass, {result.judged} spec file(s) judged.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
