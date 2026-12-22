"""The v1 size rule (size_v1) first, then the v2 rule (S401-AC13). Made-up companies and prices only."""

from __future__ import annotations

import ast
import random
from decimal import Decimal as D
from fractions import Fraction
from pathlib import Path

import pytest

from app.engine.world_rules import size_v1
from app.engine.world_rules.size_v1 import (
    CompanyInput,
    PositionInput,
    size_class,
    size_companies,
)

LIMIT = 5


def pos(
    price: str | None = "1",
    qty: str | None = "1",
    cur: str | None = "USD",
    age: int | None = 0,
) -> PositionInput:
    return PositionInput(
        D(qty) if qty is not None else None,
        D(price) if price is not None else None,
        cur,
        age,
    )


def co(
    cid: str, *positions: PositionInput, fund: bool = False, stmt: str | None = "USD"
) -> CompanyInput:
    return CompanyInput(cid, fund, stmt, tuple(positions))


def sizes(*companies: CompanyInput) -> dict[str, str]:
    return {k: v.size for k, v in size_companies(list(companies), LIMIT).sizes.items()}


@pytest.mark.parametrize(
    ("share", "size"),
    [
        (Fraction(15, 100), "great"),
        (Fraction(149, 1000), "medium"),
        (Fraction(7, 100), "medium"),
        (Fraction(69, 1000), "small"),
        (Fraction(3, 100), "small"),
        (Fraction(29, 1000), "tiny"),
        (Fraction(0), "tiny"),
        (Fraction(1), "great"),
    ],
)
def test_size_v1_edges(share, size):
    assert size_class(share)[0] == size


def test_size_v1_reason_lines_do_not_round_onto_an_edge():
    assert (
        size_class(Fraction(15, 100))[1]
        == "share of the priced total is 15% (great: 15% or more)"
    )
    assert size_class(Fraction(1499, 10000))[1].startswith(
        "share of the priced total is 14.99% (medium"
    )
    assert size_class(Fraction(14999, 100000))[1].startswith(
        "share of the priced total is 14.999% (medium"
    )
    assert (
        size_class(Fraction(29, 1000))[1]
        == "share of the priced total is 2.9% (tiny: under 3%)"
    )


def test_size_v1_percent_unit_rejected():
    for bad in (Fraction(15), Fraction(101, 100), Fraction(-1, 100)):
        with pytest.raises(ValueError, match="percent"):
            size_class(bad)


def test_size_v1_edges_through_the_whole_rule():
    # totals of 1000: 150, 149, 70, 30, 29 and the rest to make 1000 (571 in one tower)
    got = sizes(
        co("a", pos("150")),
        co("b", pos("149")),
        co("c", pos("70")),
        co("d", pos("30")),
        co("e", pos("29")),
        co("f", pos("572")),
    )
    assert got == {
        "a": "great",
        "b": "medium",
        "c": "medium",
        "d": "small",
        "e": "tiny",
        "f": "great",
    }


def test_size_v1_unpriced_and_stale_noted():
    result = size_companies(
        [
            co("a", pos("100")),
            co("b", pos("100")),
            co("c", pos("100")),
            co("none", pos(None)),
            co("old", pos("100", age=6)),
        ],
        LIMIT,
    )
    assert (
        result.sizes["none"].size == "unknown"
        and result.sizes["none"].reason == "no price stored"
    )
    assert (
        result.sizes["old"].size == "unknown"
        and "older than 5 days" in result.sizes["old"].reason
    )
    assert all(r.size != "tiny" for r in result.sizes.values())
    assert result.unpriced == 2 and result.stale == 1
    assert (
        result.note
        == "2 of 5 companies have no usable price, 1 because the price is stale"
    )
    assert size_companies([co("a", pos("1"))], LIMIT).note is None


def test_size_v1_price_age_limit_is_inclusive_and_missing_date_is_unpriced():
    assert sizes(co("a", pos(age=5))) == {"a": "great"}
    assert sizes(co("a", pos(age=6))) == {"a": "unknown"}
    assert sizes(co("a", pos(age=None))) == {"a": "unknown"}


def test_size_v1_one_tower_per_company():
    result = size_companies(
        [co("a", pos("10", "1"), pos("10", "1")), co("b", pos("10", "2"))], LIMIT
    )
    assert set(result.sizes) == {"a", "b"}


def test_size_v1_two_position_company_summed():
    result = size_companies(
        [co("a", pos("10", "3"), pos("20", "2")), co("b", pos("30", "1"))], LIMIT
    )
    assert result.sizes["a"].share == Fraction(7, 10) and result.sizes[
        "b"
    ].share == Fraction(3, 10)


def test_size_v1_one_of_two_positions_unpriced():
    result = size_companies(
        [co("a", pos("100"), pos(None)), co("b", pos("100")), co("c", pos("100"))],
        LIMIT,
    )
    assert result.sizes["a"].size == "unknown" and result.sizes["a"].share is None
    assert result.sizes["b"].share == Fraction(1, 2)


def test_size_v1_zero_price_quantity_total():
    got = size_companies(
        [co("a", pos("0")), co("b", pos("1", "0")), co("c", pos("100"))], LIMIT
    )
    assert (
        got.sizes["a"].reason == "price is zero or below"
        and got.sizes["b"].reason == "quantity is zero or below"
    )
    assert got.sizes["a"].size == got.sizes["b"].size == "unknown"
    assert (
        got.sizes["c"].size == "unknown" and got.sizes["c"].reason == "too few prices"
    )  # 1 of 3 priced
    assert sizes(co("a", pos("-1"))) == {"a": "unknown"}


def test_size_v1_three_usd_one_eur():
    result = size_companies(
        [
            co("a", pos("10")),
            co("b", pos("10")),
            co("c", pos("10")),
            co("d", pos("10", cur="EUR")),
        ],
        LIMIT,
    )
    assert all(
        r.size == "unknown" and r.reason == "exchange rates come later"
        for r in result.sizes.values()
    )


def test_size_v1_currency_check_runs_before_the_statement_filter():
    # the EUR price would be dropped at step 3 (statement is USD), but step 2 has already seen two currencies
    result = size_companies(
        [co("a", pos("10")), co("b", pos("10")), co("c", pos("10", cur="EUR"))], LIMIT
    )
    assert {r.reason for r in result.sizes.values()} == {"exchange rates come later"}


def test_size_v1_two_of_four_sized():
    got = sizes(
        co("a", pos("100")), co("b", pos("100")), co("c", pos(None)), co("d", pos(None))
    )
    assert got == {"a": "great", "b": "great", "c": "unknown", "d": "unknown"}


def test_size_v1_two_of_five_too_few():
    result = size_companies(
        [
            co("a", pos("100")),
            co("b", pos("100")),
            co("c", pos(None)),
            co("d", pos(None)),
            co("e", pos(None)),
        ],
        LIMIT,
    )
    assert (
        result.sizes["a"].size == "unknown"
        and result.sizes["a"].reason == "too few prices"
    )
    assert result.sizes["c"].reason == "no price stored"


def test_size_v1_price_not_statement_currency():
    result = size_companies(
        [co("a", pos("10"), stmt="EUR"), co("b", pos("10")), co("c", pos("10"))], LIMIT
    )
    assert (
        result.sizes["a"].size == "unknown"
        and result.sizes["a"].reason == "price is in USD, statement in EUR"
    )
    assert result.sizes["b"].share == Fraction(1, 2)  # the priced total leaves A out
    assert result.unpriced == 1


def test_size_v1_fund_without_statement_skips_currency_step_and_is_sized():
    result = size_companies(
        [co("fund", pos("10", cur="EUR"), fund=True, stmt=None)], LIMIT
    )
    assert result.sizes["fund"].size == "great"
    fund_other_currency = size_companies(
        [co("f", pos("10", cur="EUR"), fund=True, stmt="USD")], LIMIT
    )
    assert fund_other_currency.sizes["f"].size == "great"


def test_size_v1_non_fund_with_no_statement_is_unpriced():
    result = size_companies(
        [co("s", pos("10"), stmt=None), co("o", pos("10")), co("p", pos("10"))], LIMIT
    )
    assert (
        result.sizes["s"].size == "unknown"
        and result.sizes["s"].reason == "no statement stored"
    )
    assert result.sizes["o"].share == Fraction(1, 2)


def test_size_v1_priced_total_counts_only_fully_priced_companies():
    result = size_companies(
        [co("A", pos("100"), pos(None)), co("B", pos("100")), co("C", pos("100"))],
        LIMIT,
    )
    assert result.sizes["B"].share == Fraction(1, 2) and isinstance(
        result.sizes["B"].share, Fraction
    )
    assert result.sizes["A"].share is None and result.sizes["A"].size == "unknown"


def test_size_v1_empty_town_and_empty_company():
    empty = size_companies([], LIMIT)
    assert empty.sizes == {} and empty.note is None
    held_nothing = size_companies([co("a")], LIMIT)
    assert held_nothing.sizes["a"].reason == "no position held"


def test_size_v1_non_numbers_are_unpriced():
    nan = PositionInput(D(1), D("NaN"), "USD", 0)
    assert sizes(co("a", nan)) == {"a": "unknown"}


def test_size_v1_fraction_oracle():
    # thirds: 1/3 each is great; shares add to exactly 1 with no rounding
    result = size_companies(
        [co("a", pos("1")), co("b", pos("1")), co("c", pos("1"))], LIMIT
    )
    shares = [r.share for r in result.sizes.values()]
    assert shares == [Fraction(1, 3)] * 3 and sum(shares, Fraction(0)) == 1
    rng = random.Random(402)
    for _ in range(100):
        prices = [
            D(rng.randint(1, 50)) / D(rng.choice([1, 3, 7]))
            for _ in range(rng.randint(1, 8))
        ]
        r = size_companies(
            [co(f"c{i}", pos(f"{p:.20f}")) for i, p in enumerate(prices)], LIMIT
        )
        values = [Fraction(D(f"{p:.20f}")) for p in prices]
        total = sum(values, Fraction(0))
        for i, v in enumerate(values):
            share = v / total
            want = (
                "great"
                if share >= Fraction(15, 100)
                else "medium"
                if share >= Fraction(7, 100)
                else "small"
                if share >= Fraction(3, 100)
                else "tiny"
            )
            assert r.sizes[f"c{i}"].share == share and r.sizes[f"c{i}"].size == want


def test_size_v1_no_float():
    root = Path(size_v1.__file__).resolve().parent
    for path in (root / "size_v1.py", root / "wall_v1.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            assert not (
                isinstance(node, ast.Constant) and isinstance(node.value, float)
            ), path
            assert not (isinstance(node, ast.Name) and node.id == "float"), path


def test_size_v1_note_counts_stale_only_when_shown_reason_is_stale():
    result = size_companies(
        [co("a", pos("100")), co("mixed", pos(None), pos("100", age=6))], LIMIT
    )
    assert result.sizes["mixed"].reason == "no price stored"
    assert result.stale == 0
    assert result.note == "1 of 2 companies has no usable price"


def test_size_v1_note_grammar_for_one_company():
    result = size_companies([co("a", pos(None))], LIMIT)
    assert result.note == "1 of 1 company has no usable price"
    result = size_companies([co("a", pos(age=9))], LIMIT)
    assert result.note == (
        "1 of 1 company has no usable price, 1 because the price is stale"
    )


def test_size_v1_tiny_nonzero_share_never_shows_zero_percent():
    _, reason = size_class(Fraction(1, 10**30))
    assert reason.startswith("share of the priced total is 0.0")
    assert "is 0%" not in reason
    assert size_class(Fraction(0))[1].startswith("share of the priced total is 0%")


# ---- size rule v2 (S401 rev 3, S405): two currencies, one rate per pair ----

from app.engine.tables import world_rules_v2
from app.engine.world_rules import size_v2

V2 = size_v2


def p2(price="1", qty="1", cur="NOK", age=0):
    return V2.PositionInput(D(qty), D(price), cur, age)


def c2(cid, *positions, fund=False):
    return V2.CompanyInput(cid, fund, tuple(positions))


def run2(companies, rates=None):
    return V2.size_companies(list(companies), LIMIT, rates)


def test_s401_ac13_v2_owner_currency_is_nok():
    assert world_rules_v2.OWNER_CURRENCY == "NOK"
    assert world_rules_v2.WORLD_RULES_VERSION == "world_rules_v2"


def test_s401_ac13_nok_and_usd_example_shares_exact():
    # 100 NOK against 10 USD at 10.5 = 105 NOK; total 205
    r = run2(
        [
            c2("pip", p2("100")),
            c2("demo", p2("10", cur="USD")),
        ],
        {"USD": D("10.5")},
    )
    assert r.sizes["pip"].share == Fraction(100, 205)
    assert r.sizes["demo"].share == Fraction(105, 205)
    assert r.sizes["pip"].size == r.sizes["demo"].size == "great"


def test_s401_ac13_usd_price_usd_statement_priced():
    r = run2([c2("d", p2("10", cur="USD"))], {"USD": D(10)})
    assert r.sizes["d"].size == "great" and r.unpriced == 0


def test_s401_ac13_no_statement_company_is_sized_from_price_alone():
    r = run2([c2("a", p2("30")), c2("b", p2("70"))])
    assert r.sizes["a"].share == Fraction(3, 10) and r.sizes["b"].share == Fraction(
        7, 10
    )
    assert r.unpriced == 0 and r.note is None


@pytest.mark.parametrize("fund", [True, False])
def test_s401_ac13_funds_and_non_funds_are_sized_alike(fund):
    nok = c2("pip", p2("20"))  # a second price currency, so step 2 runs
    usd = c2("f", p2("2", cur="USD"), fund=fund)
    r = run2([usd, nok], {"USD": D(10)})
    assert r.sizes["f"].size == "great" and r.sizes["f"].share == Fraction(1, 2)
    r = run2([usd, nok])
    assert r.sizes["f"].reason == "no exchange rate for USD"


def test_s401_ac13_no_rate_is_unpriced_with_reason():
    r = run2([c2("pip", p2("100")), c2("d", p2("10", cur="USD"))])
    assert r.sizes["d"].size == "unknown"
    assert r.sizes["d"].reason == "no exchange rate for USD"
    assert r.sizes["pip"].share == 1  # 1 of 2 priced is half: PIP keeps its size
    assert r.unpriced == 1 and r.stale == 0


def test_s401_ac13_one_nok_two_usd_no_rate_too_few_prices():
    r = run2(
        [
            c2("pip", p2("100")),
            c2("d2", p2("10", cur="USD")),
            c2("d3", p2("10", cur="USD")),
        ]
    )
    assert r.sizes["pip"].size == "unknown"
    assert r.sizes["pip"].reason == "too few prices"
    assert r.sizes["d2"].reason == "no exchange rate for USD"


@pytest.mark.parametrize("bad", [D(0), D(-1), D("NaN"), D("Infinity")])
def test_s401_ac13_unusable_rate_is_no_rate(bad):
    r = run2([c2("d", p2("10", cur="USD")), c2("pip", p2("10"))], {"USD": bad})
    assert r.sizes["d"].reason == "no exchange rate for USD"


def test_s401_ac13_missing_values_stay_unknown_never_zero():
    r = run2(
        [
            c2(
                "d",
                p2(None, cur="USD")
                if False
                else V2.PositionInput(D(1), None, "USD", 0),
            )
        ],
        {"USD": D(10)},
    )
    assert r.sizes["d"].size == "unknown" and r.sizes["d"].share is None
    assert r.sizes["d"].reason == "no price stored"


def test_s401_ac13_stale_usd_price_still_stale_not_rate_reason():
    r = run2([c2("d", p2("10", cur="USD", age=6))], {"USD": D(10)})
    assert "older than 5 days" in r.sizes["d"].reason and r.stale == 1


def test_s401_ac13_v1_edges_and_all_nok_match_v1():
    nok = [(f"c{i}", str(10 + i * 7)) for i in range(8)]
    a = size_companies([co(k, pos(v, cur="NOK"), stmt="NOK") for k, v in nok], LIMIT)
    b = run2([c2(k, p2(v)) for k, v in nok])
    assert {k: (x.size, x.share) for k, x in a.sizes.items()} == {
        k: (x.size, x.share) for k, x in b.sizes.items()
    }


def test_s401_ac13_v1_frame_resolves_by_v1():
    # v1 still answers as it did: two price currencies, every size unknown
    r = size_companies(
        [co("a", pos("10", cur="NOK")), co("b", pos("10", cur="USD"))], LIMIT
    )
    assert {x.reason for x in r.sizes.values()} == {"exchange rates come later"}
    from app.engine.tables import world_rules_v1

    assert world_rules_v1.WORLD_RULES_VERSION == "world_rules_v1"
    assert not hasattr(world_rules_v1, "OWNER_CURRENCY")


def test_s401_ac13_v2_no_float():
    root = Path(V2.__file__).resolve().parent
    for node in ast.walk(ast.parse((root / "size_v2.py").read_text())):
        assert not (isinstance(node, ast.Constant) and isinstance(node.value, float))
        assert not (isinstance(node, ast.Name) and node.id == "float")


def test_s401_ac13_two_priced_currencies_turn_conversion_on():
    # no statements anywhere: the two price currencies alone decide
    a, b = c2("a", p2("100")), c2("b", p2("10", cur="USD"))
    r = run2([a, b], {"USD": D(30)})
    assert r.sizes["a"].share == Fraction(1, 4) and r.sizes["b"].share == Fraction(3, 4)
    r = run2([a, b], {})
    assert r.sizes["b"].reason == "no exchange rate for USD"


def test_s401_ac13_position_failing_step1_does_not_turn_conversion_on():
    # b's USD price is stale, so only NOK prices count: no rate is needed for a
    a = c2("a", p2("100"))
    b = c2("b", p2("10", cur="USD", age=6))
    r = run2([a, b], {})
    assert r.sizes["a"].share == Fraction(1)
    assert "older than 5 days" in r.sizes["b"].reason


@pytest.mark.parametrize(
    ("share", "size"),
    [
        (Fraction(15, 100), "great"),
        (Fraction(15, 100) - Fraction(1, 10**12), "medium"),
        (Fraction(7, 100), "medium"),
        (Fraction(7, 100) - Fraction(1, 10**12), "small"),
        (Fraction(3, 100), "small"),
        (Fraction(3, 100) - Fraction(1, 10**12), "tiny"),
    ],
)
def test_s401_ac13_v2_size_class_edges(share, size):
    assert V2.size_class(share)[0] == size
