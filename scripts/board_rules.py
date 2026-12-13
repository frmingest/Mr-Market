#!/usr/bin/env python3
"""The board's rules (S002), pure: no network, no git. Standard library only.

Labels: the one list in `.github/labels.json` and where else a label is named (S002-AC1, S002-AC6).
The plan against GitHub (S002-AC2 to S002-AC4): labels, milestones from the roadmap, each open issue.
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


# The plan (S002-AC2 to S002-AC4). Inputs are plain data from GitHub's REST answers and repo files; no I/O here.

SPRINT_HEADING = re.compile(r"^## Sprint (\d+): (.+?)\s*$")
TRAILING_BRACKET = re.compile(r"\s*\([^()]*\)\s*$")
ROADMAP_ROW = re.compile(r"^\|\s*Roadmap sprint\s*\|(.*)\|\s*$")
SPRINT_IN_ROW = re.compile(r"\bSprint (\d+)\b")
KIND_SHAPES = (
    ("spec", re.compile(r"^Spec: S\d{3}\b")),
    ("task", re.compile(r"^S\d{3}-T\d+:")),
    ("bug", re.compile(r"^Bug:")),
    ("decision", re.compile(r"^Decide:")),
)
AREA_BY_HUNDREDS = {0: "area:ci-ops", 1: "area:game", 2: "area:game", 3: "area:3d", 4: "area:backend",
                    5: "area:economy", 6: "area:ci-ops", 7: "area:ci-ops", 8: "area:ci-ops", 9: "area:compliance"}


@dataclass(frozen=True)
class Sprint:
    number: int
    title: str
    description: str


@dataclass(frozen=True)
class Change:
    """One write the apply will make. `what` is the plan line; `payload` is the request body."""

    kind: str  # label.create, label.update, milestone.create, milestone.update, issue.labels, issue.milestone
    target: str  # label name, milestone title or issue number
    payload: dict
    what: str


@dataclass
class Plan:
    changes: list[Change]
    notes: list[str]  # "extra" and "not placed" lines: shown, never applied, never fail the run


def plan_labels(wanted: list[Label], github: list[dict]) -> Plan:
    """Create what is missing, update a changed colour or description, list what GitHub has extra. Never delete."""
    have = {str(g["name"]).lower(): g for g in github}
    changes: list[Change] = []
    for label in wanted:
        now = have.get(label.name.lower())
        if now is None:
            changes.append(Change("label.create", label.name,
                                  {"name": label.name, "color": label.color, "description": label.description},
                                  f"create label {label.name}"))
            continue
        changed = [field for field, old, new in (("colour", str(now.get("color") or "").lower().lstrip("#"), label.color.lower()),
                                                 ("description", now.get("description") or "", label.description))
                   if old != new]
        if changed:
            changes.append(Change("label.update", str(now["name"]),
                                  {"color": label.color, "description": label.description},
                                  f"update label {now['name']} ({', '.join(changed)})"))
    wanted_names = {label.name.lower() for label in wanted}
    notes = [f"extra label {g['name']}" for g in github if str(g["name"]).lower() not in wanted_names]
    return Plan(changes, notes)


def paragraph(lines: list[str], start: int) -> str:
    out: list[str] = []
    for line in lines[start:]:
        if not line.strip() or line.startswith(("#", "|")):
            break
        out.append(line.strip())
    return " ".join(out)


def parse_sprints(path: str, text: str) -> tuple[list[Sprint], list[Problem]]:
    """Each `## Sprint N: name` heading with its **Goal.** and **Done test.** paragraphs (S002-AC3)."""
    lines = text.splitlines()
    sprints: list[Sprint] = []
    problems: list[Problem] = []
    heads = [(i, m) for i, line in enumerate(lines) if (m := SPRINT_HEADING.match(line))]
    for k, (i, m) in enumerate(heads):
        end = next((j for j in range(i + 1, len(lines)) if lines[j].startswith("## ")), len(lines))
        found: dict[str, str] = {}
        for j in range(i + 1, end):
            for key in ("Goal.", "Done test."):
                if lines[j].startswith(f"**{key}**"):
                    found[key] = paragraph(lines, j).replace("**", "")
        missing = [key.rstrip(".").lower() for key in ("Goal.", "Done test.") if key not in found]
        if missing:
            problems.append(Problem(path, i + 1, f"sprint heading has no {' and no '.join(missing)}",
                                    "Add a paragraph starting **Goal.** and one starting **Done test.**"))
            continue
        title = f"Sprint {m.group(1)}: {TRAILING_BRACKET.sub('', m.group(2))}"
        sprints.append(Sprint(int(m.group(1)), title, f"{found['Goal.']}\n\n{found['Done test.']}"))
    return sprints, problems


def sprint_number(title: str) -> int | None:
    m = re.match(r"^Sprint (\d+):", title)
    return int(m.group(1)) if m else None


def plan_milestones(sprints: list[Sprint], github: list[dict]) -> Plan:
    """One milestone per sprint, matched by its `Sprint N:` prefix. Only create and description updates."""
    have: dict[int, dict] = {}
    for g in sorted(github, key=lambda m: int(m.get("number", 0))):  # two with one prefix: the older one counts
        if (n := sprint_number(str(g.get("title", "")))) is not None:
            have.setdefault(n, g)
    changes: list[Change] = []
    for sprint in sprints:
        now = have.get(sprint.number)
        if now is None:
            changes.append(Change("milestone.create", sprint.title,
                                  {"title": sprint.title, "description": sprint.description},
                                  f"create milestone {sprint.title}"))
        elif (now.get("description") or "").replace("\r\n", "\n").strip() != sprint.description:
            changes.append(Change("milestone.update", str(now["number"]), {"description": sprint.description},
                                  f"update milestone {now['title']} (description)"))
    return Plan(changes, [])


def roadmap_sprint(spec_text: str) -> int | None:
    """The first `Sprint N` in a spec's "Roadmap sprint" row; None when the row names none ("Sprint N")."""
    for line in spec_text.splitlines():
        m = ROADMAP_ROW.match(line)
        if m:
            found = SPRINT_IN_ROW.search(m.group(1))
            return int(found.group(1)) if found else None
    return None


def kind_of(title: str) -> str | None:
    return next((kind for kind, shape in KIND_SHAPES if shape.match(title)), None)


def spec_of(title: str) -> str | None:
    m = re.search(r"\bS(\d{3})(?=\b|-)", title)
    return m.group(1) if m else None


def plan_issues(issues: list[dict], specs: dict[str, str], sprints: list[Sprint]) -> Plan:
    """Kind, area and sprint for each open issue, from repo facts only (S002-AC4).

    `specs` maps a spec number ("303") to its specification.md text. Adds labels, sets an empty milestone; never
    removes a label or changes a set milestone. Pull requests are skipped.
    """
    titles = {s.number: s.title for s in sprints}
    changes: list[Change] = []
    notes: list[str] = []
    for issue in sorted(issues, key=lambda i: i["number"]):
        if "pull_request" in issue:
            continue
        n = issue["number"]
        title = str(issue.get("title", ""))
        kind = kind_of(title)
        if kind is None:
            notes.append(f"#{n} not placed: the title has no known shape (Spec:, SNNN-Tn:, Bug:, Decide:)")
            continue
        names = {str(lab["name"]) for lab in issue.get("labels", [])}
        add = [] if kind in names else [kind]
        number = spec_of(title)
        if number is not None and not any(name.startswith("area:") for name in names):
            add.append(AREA_BY_HUNDREDS[int(number[0])])
        if add:
            changes.append(Change("issue.labels", str(n), {"labels": add}, f"#{n} add {', '.join(add)}"))
        if kind not in ("spec", "task") or issue.get("milestone"):
            continue
        text = specs.get(number) if number is not None else None
        sprint = roadmap_sprint(text) if text is not None else None
        if text is None:
            notes.append(f"#{n} not placed: S{number} has no spec folder")
        elif sprint is None:
            notes.append(f"#{n} not placed: S{number}'s Roadmap sprint row names no Sprint N")
        elif sprint not in titles:
            notes.append(f"#{n} not placed: the roadmap has no Sprint {sprint} heading")
        else:
            changes.append(Change("issue.milestone", str(n), {"sprint": sprint}, f"#{n} milestone {titles[sprint]}"))
    return Plan(changes, notes)
