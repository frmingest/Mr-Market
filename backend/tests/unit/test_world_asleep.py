"""S401-AC3, second half (S401-T8): the world answer's mood is S501's rule. Asleep and Masked are fog.

Made-up data: the company helpers from `test_world_build.py`. Today is 2026-12-01; the range is 8, 10, 12 COIN.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from app.engine.tables import mood_v1 as mood_table
from app.schemas.world_v1 import FOG_WORDS, Tower, WorldStateV1
from app.world.build import build_world
from tests.unit.test_world_build import assert_sourced_or_fog, company, inputs


def tower_for(**kw: Any) -> tuple[WorldStateV1, Tower]:
    state = build_world(inputs(company("cc", **kw)))
    (tower,) = state.towers
    return state, tower


def test_s401_ac3_stale_price_is_asleep_with_a_reason() -> None:
    _, tower = tower_for(price_date=date(2026, 11, 20))
    assert tower.mood.value == "asleep"
    assert tower.mood.reason == "Price is 11 days old"
    assert (
        tower.mood.is_fog() and tower.mood.source is None and tower.mood.as_of is None
    )
    assert tower.price.amount is None and tower.size.value == "unknown"


def test_s401_ac3_no_worth_range_is_masked_with_a_reason() -> None:
    _, tower = tower_for(worth=False)
    assert tower.mood.value == "masked" and tower.mood.reason == "No worth guess yet"


def test_s401_ac3_stale_price_and_no_worth_range_is_masked() -> None:
    _, tower = tower_for(price_date=date(2026, 11, 20), worth=False)
    assert tower.mood.value == "masked" and tower.mood.reason == "No worth guess yet"


def test_s401_ac3_no_price_is_asleep() -> None:
    _, tower = tower_for(price=None, price_date=None)
    assert tower.mood.value == "asleep" and tower.mood.reason == "No price yet"


def test_s401_ac3_undated_or_future_price_is_asleep() -> None:
    _, undated = tower_for(price_date=None)
    assert (
        undated.mood.value == "asleep"
        and undated.mood.reason == "Price date not stored"
    )
    _, future = tower_for(price_date=date(2026, 12, 2))
    assert (
        future.mood.value == "asleep"
        and future.mood.reason == "Price dated after today"
    )


def test_s401_ac3_six_day_price_asleep_five_day_price_has_a_mood() -> None:
    assert mood_table.PRICE_AGE_LIMIT_DAYS == 5
    _, six = tower_for(price_date=date(2026, 11, 25))
    _, five = tower_for(price_date=date(2026, 11, 26))
    assert six.mood.value == "asleep" and six.mood.reason == "Price is 6 days old"
    assert five.mood.value == "cheery"


def test_s401_ac3_fresh_price_gets_a_mood_with_source_and_oldest_date() -> None:
    state, tower = tower_for()
    assert tower.mood.value == "cheery"
    assert tower.mood.source == "test town: worth range and price"
    assert tower.mood.as_of == date(2026, 10, 15)  # the range's date: the older input
    assert tower.mood.reason is None
    assert state.rules_version.mood == "mood_v1"
    assert [
        build_world(inputs(company("cc", price=p))).towers[0].mood.value
        for p in ("7", "9", "12", "13")
    ] == [
        "gloomy",
        "glum",
        "cheery",
        "giddy",
    ]


def test_s401_ac3_asleep_is_a_fog_word_and_every_mood_fact_is_honest() -> None:
    assert "asleep" in FOG_WORDS and "masked" in FOG_WORDS
    for kw in (
        {},
        {"worth": False},
        {"price": None, "price_date": None},
        {"price_date": date(2026, 11, 20)},
    ):
        _, tower = tower_for(**kw)
        assert_sourced_or_fog(tower.mood)
        assert tower.mood.value in mood_table.MOOD_VALUES


def test_s401_ac3_stubs_are_gone() -> None:
    import importlib.util

    assert importlib.util.find_spec("app.world.mood_stub") is None
    assert importlib.util.find_spec("app.world.price_age_stub") is None
