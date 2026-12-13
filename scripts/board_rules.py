#!/usr/bin/env python3
"""The board's rules (S002), pure: no network, no git. Standard library only.

Labels: the one list in `.github/labels.json` and where else a label is named (S002-AC1, S002-AC6).
The plan against GitHub (labels, milestones, issues) joins this file in S002-T2.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass

KIND_LABELS = ("spec", "task", "bug", "decision")
COLOUR = re.compile(r"^[0-9a-fA-F]{6}$")
BACKTICKED = re.compile(r"`([^`\s]+)`")
FORM_LABELS = re.compile(r"^labels:\s*\[(.*)\]\s*$")
SCRIPT_LABEL = re.compile(r"""^\s*LABEL(?:_[A-Z]+)?\s*=\s*["']([^"']+)["']""")
QUERY_LABEL = re.compile(r"""[?&]labels=([A-Za-z0-9:_\-,]+)""")
TABLE_HEADING = "## Board and labels"


@dataclass(frozen=True)
class Problem:
    path: str
    line: int | None
    what: str
    fix: str

    def __str__(self) -> str:
        where = f"{self.path}:{self.line}" if self.line else self.path
        return f"{where}: {self.what}. {self.fix}"


@dataclass(frozen=True)
class Label:
    name: str
    color: str
    description: str


def load_labels(path: str, text: str) -> tuple[list[Label], list[Problem]]:
    """Read the label list; a duplicate name (case ignored) or a colour that is not six hex digits is a problem."""
    try:
        raw = json.loads(text)
    except json.JSONDecodeError as err:
        return [], [Problem(path, err.lineno, f"is not valid JSON ({err.msg})", "Fix the JSON")]
    if not isinstance(raw, list):
        return [], [Problem(path, None, "is not a list of labels", "Make it a JSON list of {name, color, description}")]
    labels: list[Label] = []
    problems: list[Problem] = []
    seen: set[str] = set()
    for i, item in enumerate(raw, start=1):
        if not isinstance(item, dict) or not isinstance(item.get("name"), str) or not item["name"].strip():
            problems.append(Problem(path, None, f"entry {i} has no name", "Give every entry a name, color and description"))
            continue
        name = item["name"]
        color = str(item.get("color", ""))
        if name.lower() in seen:
            problems.append(Problem(path, None, f"label '{name}' is listed twice", "Keep one entry per label"))
        seen.add(name.lower())
        if not COLOUR.match(color):
            problems.append(Problem(path, None, f"label '{name}' has colour '{color}', not six hex digits",
                                    "Write the colour as six hex digits without '#', such as 0e8a16"))
        labels.append(Label(name, color.lower(), str(item.get("description", ""))))
    return labels, problems


def form_labels(text: str) -> list[tuple[int, str]]:
    """Labels an issue form sets: its top-level `labels: [...]` line."""
    found: list[tuple[int, str]] = []
    for n, line in enumerate(text.splitlines(), start=1):
        m = FORM_LABELS.match(line)
        if m:
            found += [(n, part.strip().strip("\"'")) for part in m.group(1).split(",") if part.strip()]
    return found


def config_labels(text: str) -> list[tuple[int, str]]:
    """Labels the issue chooser config names: backticked tokens on comment lines."""
    return [(n, name) for n, line in enumerate(text.splitlines(), start=1)
            if line.lstrip().startswith("#") for name in BACKTICKED.findall(line)]


def script_labels(text: str) -> list[tuple[int, str]]:
    """Labels a script names: `LABEL... = "x"` constants and literal `labels=` query values."""
    found: list[tuple[int, str]] = []
    for n, line in enumerate(text.splitlines(), start=1):
        m = SCRIPT_LABEL.match(line)
        if m:
            found.append((n, m.group(1)))
        for q in QUERY_LABEL.findall(line):
            found += [(n, name) for name in q.split(",") if name]
    return found


def table_labels(text: str) -> list[tuple[int, str]] | None:
    """Labels in the first cell of each row of the table under "## Board and labels"; None if there is no table."""
    lines = text.splitlines()
    try:
        start = next(i for i, line in enumerate(lines) if line.strip() == TABLE_HEADING)
    except StopIteration:
        return None
    found: list[tuple[int, str]] = []
    in_table = False
    for i in range(start + 1, len(lines)):
        line = lines[i]
        if line.startswith("## "):
            break
        if line.startswith("|"):
            in_table = True
            first = line.strip("|").split("|")[0]
            found += [(i + 1, name) for name in BACKTICKED.findall(first)]
        elif in_table:
            break
    return found if in_table else None


def unknown(path: str, named: list[tuple[int, str]], known: set[str]) -> list[Problem]:
    list_path = ".github/labels.json"
    return [Problem(path, n, f"names label '{name}', which {list_path} lacks",
                    f"Add '{name}' to {list_path}, or use a label the list has")
            for n, name in named if name not in known]
