"""S501-T3: the mood in the client contract (S501-AC22). Edges, limits and currencies live in one table."""

from __future__ import annotations

import ast
import json
from pathlib import Path

from app.engine.tables import mood_v1 as table
from scripts.export_openapi import CONTRACT

ROOT = Path(__file__).resolve().parents[3]
TABLE_FILE = ROOT / "backend" / "app" / "engine" / "tables" / "mood_v1.py"
TABLE_NAMES = {
    "BAND_SIDES",
    "ABOVE_HIGH_MOOD",
    "RANGE_AGE_LIMIT_DAYS",
    "PRICE_AGE_LIMIT_DAYS",
    "MAX_ADJUSTED_EXPONENT",
    "ACCEPTED_CURRENCIES",
}


def schemas() -> dict[str, dict]:  # type: ignore[type-arg]
    doc = json.loads(CONTRACT.read_text(encoding="utf-8"))
    return doc["components"]["schemas"]  # type: ignore[no-any-return]


def test_s501_ac22_contract_lists_six_moods_and_version() -> None:
    s = schemas()
    tower_mood = s["Tower"]["properties"]["mood"]
    assert tower_mood == {"$ref": "#/components/schemas/MoodFact"}
    value = s["MoodFact"]["properties"]["value"]
    assert sorted(value["enum"]) == sorted(table.MOOD_VALUES)
    assert "value" in s["MoodFact"]["required"]
    rules = s["RulesVersion"]
    assert rules["properties"]["mood"] == {"title": "Mood", "type": "string"}
    assert "mood" in rules["required"]


def test_s501_ac22_limits_and_currencies_only_in_table() -> None:
    """No other backend file assigns a mood edge, limit or currency list; the contract and browser hold none."""
    for path in sorted((ROOT / "backend" / "app").rglob("*.py")):
        if path == TABLE_FILE:
            continue
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign | ast.AnnAssign):
                targets = (
                    node.targets if isinstance(node, ast.Assign) else [node.target]
                )
                names = {t.id for t in targets if isinstance(t, ast.Name)}
                assert not names & TABLE_NAMES, f"{path}: {names & TABLE_NAMES}"
    contract = CONTRACT.read_text(encoding="utf-8")
    browser = [
        p.read_text(encoding="utf-8")
        for p in sorted((ROOT / "frontend" / "src").rglob("*"))
        if p.suffix in {".ts", ".tsx"} and not p.name.endswith(".test.ts")
    ]
    for text in [contract, *browser]:
        for name in TABLE_NAMES:
            assert name not in text
        assert '"NOK"' not in text and '"COIN"' not in text  # no currency list
    assert (
        "180" not in contract and "maximum" not in contract
    )  # no limit travels in the shape
