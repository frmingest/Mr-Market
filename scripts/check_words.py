#!/usr/bin/env python3
"""Words lint: no banned word in any shown UI string (Mr Market starter kit, handbook/06-quality).

Copy to `scripts/check_words.py`. Standard library only.

Reads `docs/compliance/banned-words.txt` (format in that file's header: a term, `re:` pattern or `allow:` exception
per line) and checks every string literal in the words files: `frontend/src/places/*/words.ts` and everything under
`frontend/src/data/words/`. The app's own name ("Mr Market") is an `allow:` line, so it is never a hit.

It reads quoted strings only ('...', "...", `...` without ${}), so identifiers and comments are never linted.
Exit 1 and `file:line: "word" in "the string"` for each hit.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

# The list's one parser lives with the app (S408): standard library only, so no install is needed here.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.brain.banned import lint_string, load_rules  # noqa: E402

STRING = re.compile(r"""'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)`""")


def lint_source(text: str, allow, banned) -> list[tuple[int, str, str]]:
    """[(line number, term, string)] for a TypeScript or JSON source text."""
    hits = []
    for m in STRING.finditer(text):
        s = next(g for g in m.groups() if g is not None)
        line_no = text.count("\n", 0, m.start()) + 1
        for term in lint_string(s, allow, banned):
            hits.append((line_no, term, s))
    return hits


def word_files(roots: list[Path]) -> list[Path]:
    files: list[Path] = []
    for root in roots:
        if root.is_file():
            files.append(root)
        elif root.is_dir():
            files += [p for p in sorted(root.rglob("*")) if p.suffix in {".ts", ".tsx", ".json"} and p.is_file()]
    return files


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--list", type=Path, default=Path("docs/compliance/banned-words.txt"))
    ap.add_argument("--places", type=Path, default=Path("frontend/src/places"))
    ap.add_argument("--shared", type=Path, default=Path("frontend/src/data/words"))
    args = ap.parse_args(argv)
    if not args.list.is_file():
        print(f"::error::{args.list} is missing")
        return 1
    allow, banned = load_rules(args.list.read_text(encoding="utf-8"))
    places = sorted(args.places.glob("*/words.*")) if args.places.is_dir() else []
    files = word_files([*places, args.shared])
    bad = 0
    for f in files:
        for line_no, term, s in lint_source(f.read_text(encoding="utf-8"), allow, banned):
            bad += 1
            print(f"{f}:{line_no}: banned word {term!r} in {s!r}")
    print(f"Words lint: {len(files)} file(s), {bad} hit(s).")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
