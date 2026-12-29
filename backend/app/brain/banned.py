"""The one parser of `docs/compliance/banned-words.txt` (S408 plan decision 7; format in that file's header).

`scripts/check_words.py` imports it, and CI runs that with plain python3: standard library only, and
`app/__init__.py` and `app/brain/__init__.py` import nothing.
"""

from __future__ import annotations

import re
from pathlib import Path

# The same layout in the repository and in the image (/app).
LIST_PATH = Path(__file__).resolve().parents[3] / "docs/compliance/banned-words.txt"

Allowed = list[re.Pattern[str]]
Banned = list[tuple[str, re.Pattern[str]]]


def load_rules(text: str) -> tuple[Allowed, Banned]:
    """(allow patterns, [(label, pattern)] for banned terms)."""
    allow: Allowed = []
    banned: Banned = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("allow:"):
            phrase = re.escape(line[6:].strip())
            allow.append(re.compile(r"\b" + phrase + r"(?!\w)", re.IGNORECASE))
        elif line.startswith("re:"):
            banned.append((line, re.compile(line[3:], re.IGNORECASE)))
        else:
            term = r"(?<!\w)" + re.escape(line) + r"(?!\w)"
            banned.append((line, re.compile(term, re.IGNORECASE)))
    return allow, banned


def lint_string(s: str, allow: Allowed, banned: Banned) -> list[str]:
    """Banned terms found in one string, after the allowed phrases are blanked out."""
    for pat in allow:
        s = pat.sub(lambda m: " " * len(m.group(0)), s)
    return [label for label, pat in banned if pat.search(s)]


def load_banned(path: Path | None = None) -> tuple[Allowed, Banned]:
    """The list from disk. Missing, unreadable, broken or empty: raises, never an empty list."""
    try:
        rules = load_rules((path or LIST_PATH).read_text(encoding="utf-8"))
    except re.error as exc:
        raise ValueError("the banned-words list has a broken pattern") from exc
    if not rules[1]:
        raise ValueError("the banned-words list names no word")
    return rules
