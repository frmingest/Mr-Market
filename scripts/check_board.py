#!/usr/bin/env python3
"""The board check (S002-AC1, S002-AC6): every label anything names is in `.github/labels.json`.

Offline and standard library only, like the other hygiene checks; CI runs it in "Specs and hygiene".

    python3 scripts/check_board.py [--root DIR]

Exit 0 with no problem, 1 with any; one line per problem: path, line, what is wrong, what to do.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parent)]
from board_rules import (
    KIND_LABELS,
    Problem,
    config_labels,
    form_labels,
    load_labels,
    script_labels,
    table_labels,
    unknown,
)

LABELS = ".github/labels.json"
FORMS = ".github/ISSUE_TEMPLATE"
WORKFLOW = "docs/handbook/07-process/workflow.md"
PADDED = re.compile(r"\bS\d{3}-T0\d")


def read(root: Path, rel: str, problems: list[Problem]) -> str | None:
    try:
        return (root / rel).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as err:
        problems.append(Problem(rel, None, f"cannot be read ({err.__class__.__name__})", "Restore the file"))
        return None


def check_forms(root: Path, known: set[str], problems: list[Problem]) -> None:
    for path in sorted((root / FORMS).glob("*.yml")):
        rel = path.relative_to(root).as_posix()
        text = read(root, rel, problems)
        if text is None:
            continue
        if path.name == "config.yml":
            problems += unknown(rel, config_labels(text), known)
            continue
        named = form_labels(text)
        problems += unknown(rel, named, known)
        kinds = [name for _, name in named if name in KIND_LABELS]
        if len(kinds) != 1:
            problems.append(Problem(rel, named[0][0] if named else None,
                                    f"sets {len(kinds)} kind labels ({', '.join(kinds) or 'none'})",
                                    f"Set exactly one of {', '.join(KIND_LABELS)}"))
        for n, line in enumerate(text.splitlines(), start=1):
            if PADDED.search(line):
                problems.append(Problem(rel, n, "uses a task ID with a leading zero",
                                        "Write task IDs unpadded, such as S101-T3"))


def check(root: Path) -> list[Problem]:
    problems: list[Problem] = []
    text = read(root, LABELS, problems)
    if text is None:
        return problems
    labels, found = load_labels(LABELS, text)
    problems += found
    if not labels:  # an unreadable list would make every label look unknown
        return problems
    known = {label.name for label in labels}
    check_forms(root, known, problems)
    for path in sorted((root / "scripts").glob("*.py")):
        rel = path.relative_to(root).as_posix()
        body = read(root, rel, problems)
        if body is not None:
            problems += unknown(rel, script_labels(body), known)
    body = read(root, WORKFLOW, problems)
    if body is not None:
        rows = table_labels(body)
        if rows is None:
            problems.append(Problem(WORKFLOW, None, "has no label table under \"## Board and labels\"",
                                    "Restore the table"))
        else:
            problems += unknown(WORKFLOW, rows, known)
            listed = {name for _, name in rows}
            problems += [Problem(WORKFLOW, None, f"label table leaves out '{name}', which {LABELS} has",
                                 f"Add a row naming '{name}' to the table under \"## Board and labels\"")
                         for name in sorted(known - listed)]
    return problems


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args(argv)
    problems = check(args.root)
    for problem in problems:
        print(problem)
    print(f"Board check: {len(problems)} problem(s)." if problems else "Board check: pass.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
