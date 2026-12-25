"""S111-T1: the storm price rule (S111-AC5), exact values only."""

from __future__ import annotations

from decimal import Decimal, localcontext

import pytest

from app.engine.tables import storm_v1 as table
from app.engine.world_rules.storm_v1 import storm_price


def after(price: str, fall: str) -> str | None:
    got = storm_price(Decimal(price), Decimal(fall))
    return None if got is None else format(got, "f")


def test_s111_ac5_the_three_falls_and_the_version() -> None:
    assert table.STORM_RULES_VERSION == "storm_v1"
    assert [str(f) for f in table.FALLS] == ["0.20", "0.35", "0.50"]


@pytest.mark.parametrize(
    ("price", "expected"),
    [
        ("80", ["64.00", "52.00", "40.00"]),
        ("12.345", ["9.88", "8.02", "6.17"]),
        ("0.07", ["0.0560", "0.0455", "0.0350"]),
        ("1.20", ["0.96", "0.78", "0.60"]),  # today 1 or more: two places
    ],
)
def test_s111_ac5_the_specs_prices(price: str, expected: list[str]) -> None:
    assert [after(price, str(f)) for f in table.FALLS] == expected


@pytest.mark.parametrize(
    ("price", "fall", "expected"),
    [
        ("0.9999", "0.35", "0.6499"),  # just under 1: four places
        ("1", "0.35", "0.65"),  # at 1: two places
        ("1.00", "0.20", "0.80"),
        ("1.0001", "0.35", "0.65"),
    ],
)
def test_s111_ac5_places_go_by_todays_price(
    price: str, fall: str, expected: str
) -> None:
    assert after(price, fall) == expected


@pytest.mark.parametrize(
    ("price", "expected"),
    [
        ("1.01", "0.50"),  # 0.505: down to even
        ("1.03", "0.52"),  # 0.515: up to even
        ("0.0003", "0.0002"),  # 0.00015
        ("0.0005", "0.0002"),  # 0.00025
    ],
)
def test_s111_ac5_ties_round_half_to_even(price: str, expected: str) -> None:
    assert after(price, "0.50") == expected


@pytest.mark.parametrize(
    "price", ["0", "-0", "-1", "-0.07", "NaN", "sNaN", "Infinity", "-Infinity"]
)
def test_s111_ac5_no_storm_price_for_a_price_that_is_not_one(price: str) -> None:
    assert [storm_price(Decimal(price), f) for f in table.FALLS] == [None] * 3


@pytest.mark.parametrize("price", ["0.00005", "0.0001"])
def test_s111_ac5_a_known_price_never_becomes_zero(price: str) -> None:
    assert after(price, "0.50") is None


def test_s111_ac5_an_unknown_price_stays_unknown() -> None:
    assert storm_price(None, Decimal("0.35")) is None


def test_s111_ac5_the_callers_precision_changes_nothing() -> None:
    with localcontext() as ctx:
        ctx.prec = 3
        assert after("123456.789", "0.35") == "80246.91"
