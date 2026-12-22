"""S405-AC16 (unit half): the rate pick feeding the size rule through the build. Made-up companies."""

from __future__ import annotations

from datetime import date
from decimal import Decimal as D

import pytest

from app.facts.market.fx_pick import FxRate
from app.world.build import build_world
from app.world.inputs import WorldInputs
from app.world.sample_town import CompanyIn, PositionIn, StatementIn

DAY = date(2026, 12, 8)  # a Tuesday


def comp(
    cid: str, cur: str, price: str = "100", statement: str | None = "same"
) -> CompanyIn:
    return CompanyIn(
        id=cid,
        name=f"Made Up {cid}",
        ticker=cid.upper(),
        sector="Industrials",
        instrument_type="stock",
        statement=None
        if statement is None
        else StatementIn(
            as_of=date(2026, 9, 30),
            currency=cur if statement == "same" else statement,
        ),
        position=PositionIn(
            quantity="1", price=price, currency=cur, price_date=date(2026, 12, 8)
        ),
    )


def world(rate_day: date | None, *companies: CompanyIn):
    rates = () if rate_day is None else (FxRate(rate_day, "USD", "NOK", D(10)),)
    return build_world(
        WorldInputs(
            mode="real", source="t", judged_on=DAY, companies=companies, fx_rates=rates
        )
    )


def sizes(state):
    return {t.id: (t.size.value, t.size.reason) for t in state.towers}


def test_s405_ac16_two_currency_sizes():
    s = sizes(
        world(date(2026, 12, 8), comp("pip", "NOK", "1000"), comp("d3", "USD", "100"))
    )
    assert s["pip"][0] != "unknown" and s["d3"][0] != "unknown"
    assert s["pip"][1].startswith("share of the priced total is 50%")


def test_s405_ac16_rate_age_five_ok_six_not():
    five = sizes(world(date(2026, 12, 3), comp("pip", "NOK"), comp("d3", "USD")))
    six = sizes(world(date(2026, 12, 2), comp("pip", "NOK"), comp("d3", "USD")))
    assert five["d3"][0] != "unknown"
    assert six["d3"] == ("unknown", "no exchange rate for USD")
    assert six["pip"][0] != "unknown"  # 1 of 2 priced: PIP keeps its size


def test_s405_ac16_monday_close_tuesday_rate():
    state = world(date(2026, 12, 8), comp("pip", "NOK"), comp("d3", "USD"))
    assert sizes(state)["d3"][0] != "unknown"


def test_s405_ac16_later_rate_ignored():
    s = sizes(world(date(2026, 12, 9), comp("pip", "NOK"), comp("d3", "USD")))
    assert s["d3"] == ("unknown", "no exchange rate for USD")


def test_s405_ac16_no_rate_counts_unpriced():
    one_of_two = sizes(world(None, comp("pip", "NOK"), comp("d2", "USD")))
    assert one_of_two["pip"][0] != "unknown"
    one_of_three = sizes(
        world(None, comp("pip", "NOK"), comp("d2", "USD"), comp("d3", "USD"))
    )
    assert one_of_three["pip"] == ("unknown", "too few prices")


def test_s405_ac16_rules_version_is_v2():
    assert world(None, comp("pip", "NOK")).rules_version.world_rules == "world_rules_v2"


def test_s405_ac16_walls_ignore_rates():
    a = world(None, comp("pip", "NOK"), comp("d3", "USD"))
    b = world(date(2026, 12, 8), comp("pip", "NOK"), comp("d3", "USD"))
    assert [t.wall for t in a.towers] == [t.wall for t in b.towers]
    assert [t.mood for t in a.towers] == [t.mood for t in b.towers]


@pytest.mark.parametrize("cur", ["NOK"])
def test_s405_ac16_nok_only_needs_no_rate(cur):
    assert sizes(world(None, comp("pip", cur)))["pip"][0] != "unknown"


def test_s405_ac16_one_currency_needs_no_rate_usd_only():
    s = sizes(world(None, comp("a", "USD"), comp("b", "USD")))
    assert s["a"][0] != "unknown" and s["b"][0] != "unknown"
    assert s["a"][1].startswith("share of the priced total is 50%")


def test_s405_ac16_one_currency_coin_only_needs_no_rate():
    s = sizes(world(None, comp("a", "COIN", "300"), comp("b", "COIN", "100")))
    assert s["a"][1].startswith("share of the priced total is 75%")


def test_s405_ac16_two_currencies_still_need_a_rate():
    s = sizes(world(None, comp("a", "NOK"), comp("b", "NOK"), comp("c", "USD")))
    assert s["c"] == ("unknown", "no exchange rate for USD")


def test_s405_ac16_no_statement_is_sized_from_price_alone():
    s = sizes(
        world(
            None,
            comp("a", "NOK", "300", statement=None),
            comp("b", "NOK", "100", statement=None),
        )
    )
    assert s["a"][1].startswith("share of the priced total is 75%")
    assert s["b"][1].startswith("share of the priced total is 25%")


def test_s405_ac16_nok_price_usd_statement_is_sized():
    s = sizes(world(None, comp("a", "NOK", statement="USD"), comp("b", "NOK")))
    assert s["a"][1].startswith("share of the priced total is 50%")


def test_s405_ac16_usd_price_nok_statement_is_converted_and_sized():
    # 100 USD at 10 = 1000 NOK against 1000 NOK
    s = sizes(
        world(
            date(2026, 12, 8),
            comp("a", "USD", "100", statement="NOK"),
            comp("b", "NOK", "1000"),
        )
    )
    assert s["a"][1].startswith("share of the priced total is 50%")
