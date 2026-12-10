"""S501-T2: no trading word in any mood value or reason the server can send (S501-AC24, server half).

Two checks: the repo's banned-words list (`scripts/check_words.py`) and ET-9's pattern
(`.claude/standards/economy-and-truth.md`). The browser's labels and lines are S501-T3's half.
"""

from __future__ import annotations

import importlib.util
import re
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from types import ModuleType

from app.engine.tables.mood_v1 import (
    MOOD_VALUES,
    PRICE_AGE_LIMIT_DAYS,
    RANGE_AGE_LIMIT_DAYS,
)
from app.engine.world_rules import mood_v1 as rule
from app.engine.world_rules.mood_v1 import MoodInputs, PriceInput, RangeInput, mood_for

ROOT = Path(__file__).resolve().parents[3]
ET9 = re.compile(
    r"\b(buy|sell|trade|order|target price|entry|exit|act now|opportunit)",
    re.IGNORECASE,
)
TODAY = date(2026, 12, 1)


def _check_words() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "check_words", ROOT / "scripts" / "check_words.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def every_reason() -> set[str]:
    """The fixed reasons in the rule, plus the two counted ones at N = 6 and 181, as the rule gives them."""
    fixed = {
        v
        for k, v in vars(rule).items()
        if k.isupper() and isinstance(v, str) and not k.startswith("_")
    }
    d = Decimal
    old_range = RangeInput(
        d(8), d(10), d(12), "COIN", TODAY - timedelta(days=RANGE_AGE_LIMIT_DAYS + 1)
    )
    fresh_range = RangeInput(d(8), d(10), d(12), "COIN", TODAY)
    old_price = PriceInput(
        d(10), "COIN", TODAY - timedelta(days=PRICE_AGE_LIMIT_DAYS + 1)
    )
    counted = {
        mood_for(MoodInputs(old_range, None), TODAY).reason,
        mood_for(MoodInputs(fresh_range, old_price), TODAY).reason,
    }
    assert counted == {"Worth guess is 181 days old", "Price is 6 days old"}
    return fixed | {r for r in counted if r}


def test_s501_ac24_values_and_reasons_no_banned_word() -> None:
    words = set(MOOD_VALUES) | every_reason()
    assert len(every_reason()) >= 13  # 11 fixed reasons and 2 counted ones
    cw = _check_words()
    allow, banned = cw.load_rules(
        (ROOT / "docs" / "compliance" / "banned-words.txt").read_text(encoding="utf-8")
    )
    for text in sorted(words):
        assert cw.lint_string(text, allow, banned) == [], text
        assert ET9.search(text) is None, text


def test_s501_ac24_the_check_would_catch_a_banned_reason() -> None:
    cw = _check_words()
    allow, banned = cw.load_rules(
        (ROOT / "docs" / "compliance" / "banned-words.txt").read_text(encoding="utf-8")
    )
    assert cw.lint_string("Time to sell", allow, banned)
    assert ET9.search("A buying opportunity")
