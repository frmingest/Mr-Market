"""Write or check `fixtures/worlds/sample-town.json`, the browser copy of the sample town (S402-AC5).

    python -m scripts.check_fixtures            run the made-up checks (S402-AC3), then check the file
    python -m scripts.check_fixtures --write    run the checks, then write the file
    python -m scripts.check_fixtures --check    run the checks, then exit 1 if the file is not the server's answer

The file is `{"/world": body}`, the body the sample-mode route would send. Keys are sorted and the text ends
with one newline. A check names the first key that differs.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from app.world import sample_check
from app.world.build import build_world
from app.world.inputs import read_sample_inputs
from app.world.sample_town import TOWN_FILE

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = ROOT / "fixtures" / "worlds" / "sample-town.json"
NAME_LIST = ROOT / "docs" / "compliance" / "made-up-names.txt"


def town_problems(town: dict[str, Any]) -> list[str]:
    entries = sample_check.parse_name_list(NAME_LIST.read_text(encoding="utf-8"))
    return sample_check.check_all(town, entries)


def build_text() -> str:
    body = json.loads(build_world(read_sample_inputs()).model_dump_json())
    return (
        json.dumps({"/world": body}, indent=2, sort_keys=True, ensure_ascii=False)
        + "\n"
    )


def first_difference(have: Any, want: Any, path: str = "") -> str | None:
    """The path of the first key (or list place) where the two differ, or None when equal."""
    if isinstance(have, dict) and isinstance(want, dict):
        for key in sorted(set(have) | set(want)):
            where = f"{path}.{key}" if path else str(key)
            if key not in have or key not in want:
                return where
            found = first_difference(have[key], want[key], where)
            if found is not None:
                return found
        return None
    if isinstance(have, list) and isinstance(want, list):
        for i in range(max(len(have), len(want))):
            where = f"{path}[{i}]"
            if i >= len(have) or i >= len(want):
                return where
            found = first_difference(have[i], want[i], where)
            if found is not None:
                return found
        return None
    if type(have) is not type(want) or have != want:
        return path or "(whole file)"
    return None


def main(argv: list[str] | None = None, *, fixture: Path = FIXTURE) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--write", action="store_true", help="write the file")
    mode.add_argument("--check", action="store_true", help="fail if the file is stale")
    args = parser.parse_args(argv)

    town = json.loads(TOWN_FILE.read_text(encoding="utf-8"))
    problems = town_problems(town)
    if problems:
        for problem in problems:
            print(f"sample town: {problem}", file=sys.stderr)
        return 1
    text = build_text()
    if args.write:
        fixture.parent.mkdir(parents=True, exist_ok=True)
        fixture.write_text(text, encoding="utf-8")
        print(f"wrote {fixture}")
        return 0
    if not fixture.is_file():
        print(
            f"{fixture} is missing: run `python -m scripts.check_fixtures --write` in backend/",
            file=sys.stderr,
        )
        return 1
    try:
        have = json.loads(fixture.read_text(encoding="utf-8"))
    except ValueError:
        print(f"{fixture} is not valid JSON", file=sys.stderr)
        return 1
    where = first_difference(have, json.loads(text))
    if where is not None or fixture.read_text(encoding="utf-8") != text:
        print(
            f"{fixture.name} is stale: first difference at {where or '(formatting)'}; "
            "run `python -m scripts.check_fixtures --write` in backend/ and commit it",
            file=sys.stderr,
        )
        return 1
    print(f"{fixture.name} is current")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
