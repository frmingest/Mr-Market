"""The sample town's marks: made up, and judged on the file's own day (S112-T2, plan decision 8).

The file is `fixtures/sample_marks_v1.json`; its ids are the sample town's. The raven and the hurdle still
come from the rule. No session, no stored row, no clock.
"""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

from app.engine.tables import returns_record_v1 as t
from app.engine.world_rules.returns_record_v1 import HURDLE, report_is_new
from app.schemas.marks_v1 import MarksV1
from app.world.sample_town import load_sample_town

MARKS_FILE = Path(__file__).resolve().parent / "fixtures" / "sample_marks_v1.json"


def sample_marks(path: Path = MARKS_FILE) -> MarksV1:
    """The towers in name order, as the real ones are."""
    stored = json.loads(path.read_text(encoding="utf-8"))
    as_of = date.fromisoformat(stored["as_of"])
    names = {c.id: c.name.casefold() for c in load_sample_town().companies}
    towers = []
    for row in sorted(stored["towers"], key=lambda r: (names[r["id"]], r["id"])):
        published, good = row["published_on"], row["good_years"]
        report = None
        if published is not None:
            day = date.fromisoformat(published)
            report = {"published_on": day, "new": report_is_new(day, as_of)}
        returns = {
            "tier": row["tier"],
            "good_years": good,
            "years": None if good is None else t.WINDOW_YEARS,
            "hurdle": None if good is None else format(HURDLE, "f"),
            "reason": row["reason"],
            "year_end": row["year_end"],
        }
        towers.append({"id": row["id"], "report": report, "returns": returns})
    return MarksV1.model_validate(
        {"rules_version": t.RULES_VERSION, "as_of": as_of, "towers": towers}
    )
