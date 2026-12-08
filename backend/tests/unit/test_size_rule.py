"""S401-AC12: the size rule. Made-up companies and prices only."""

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
def test_s401_ac12_edges(share, size):
    assert size_class(share)[0] == size


def test_s401_ac12_reason_lines_do_not_round_onto_an_edge():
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


def test_s401_ac12_percent_unit_rejected():
    for bad in (Fraction(15), Fraction(101, 100), Fraction(-1, 100)):
        with pytest.raises(ValueError, match="percent"):
            size_class(bad)


def test_s401_ac12_edges_through_the_whole_rule():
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


def test_s401_ac12_unpriced_and_stale_noted():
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


def test_s401_ac12_price_age_limit_is_inclusive_and_missing_date_is_unpriced():
    assert sizes(co("a", pos(age=5))) == {"a": "great"}
    assert sizes(co("a", pos(age=6))) == {"a": "unknown"}
    assert sizes(co("a", pos(age=None))) == {"a": "unknown"}


def test_s401_ac12_one_tower_per_company():
    result = size_companies(
        [co("a", pos("10", "1"), pos("10", "1")), co("b", pos("10", "2"))], LIMIT
    )
    assert set(result.sizes) == {"a", "b"}


def test_s401_ac12_two_position_company_summed():
    result = size_companies(
        [co("a", pos("10", "3"), pos("20", "2")), co("b", pos("30", "1"))], LIMIT
    )
    assert result.sizes["a"].share == Fraction(7, 10) and result.sizes[
        "b"
    ].share == Fraction(3, 10)


def test_s401_ac12_one_of_two_positions_unpriced():
    result = size_companies(
        [co("a", pos("100"), pos(None)), co("b", pos("100")), co("c", pos("100"))],
        LIMIT,
    )
    assert result.sizes["a"].size == "unknown" and result.sizes["a"].share is None
    assert result.sizes["b"].share == Fraction(1, 2)


def test_s401_ac12_zero_price_quantity_total():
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


def test_s401_ac12_three_usd_one_eur():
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


def test_s401_ac12_currency_check_runs_before_the_statement_filter():
    # the EUR price would be dropped at step 3 (statement is USD), but step 2 has already seen two currencies
    result = size_companies(
        [co("a", pos("10")), co("b", pos("10")), co("c", pos("10", cur="EUR"))], LIMIT
    )
    assert {r.reason for r in result.sizes.values()} == {"exchange rates come later"}


def test_s401_ac12_two_of_four_sized():
    got = sizes(
        co("a", pos("100")), co("b", pos("100")), co("c", pos(None)), co("d", pos(None))
    )
    assert got == {"a": "great", "b": "great", "c": "unknown", "d": "unknown"}


def test_s401_ac12_two_of_five_too_few():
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


def test_s401_ac12_price_not_statement_currency():
    result = size_companies(
        [co("a", pos("10"), stmt="EUR"), co("b", pos("10")), co("c", pos("10"))], LIMIT
    )
    assert (
        result.sizes["a"].size == "unknown"
        and result.sizes["a"].reason == "price is in USD, statement in EUR"
    )
    assert result.sizes["b"].share == Fraction(1, 2)  # the priced total leaves A out
    assert result.unpriced == 1


def test_s401_ac12_fund_without_statement_skips_currency_step_and_is_sized():
    result = size_companies(
        [co("fund", pos("10", cur="EUR"), fund=True, stmt=None)], LIMIT
    )
    assert result.sizes["fund"].size == "great"
    fund_other_currency = size_companies(
        [co("f", pos("10", cur="EUR"), fund=True, stmt="USD")], LIMIT
    )
    assert fund_other_currency.sizes["f"].size == "great"


def test_s401_ac12_non_fund_with_no_statement_is_unpriced():
    result = size_companies(
        [co("s", pos("10"), stmt=None), co("o", pos("10")), co("p", pos("10"))], LIMIT
    )
    assert (
        result.sizes["s"].size == "unknown"
        and result.sizes["s"].reason == "no statement stored"
    )
    assert result.sizes["o"].share == Fraction(1, 2)


def test_s401_ac12_priced_total_counts_only_fully_priced_companies():
    result = size_companies(
        [co("A", pos("100"), pos(None)), co("B", pos("100")), co("C", pos("100"))],
        LIMIT,
    )
    assert result.sizes["B"].share == Fraction(1, 2) and isinstance(
        result.sizes["B"].share, Fraction
    )
    assert result.sizes["A"].share is None and result.sizes["A"].size == "unknown"


def test_s401_ac12_empty_town_and_empty_company():
    empty = size_companies([], LIMIT)
    assert empty.sizes == {} and empty.note is None
    held_nothing = size_companies([co("a")], LIMIT)
    assert held_nothing.sizes["a"].reason == "no position held"


def test_s401_ac12_non_numbers_are_unpriced():
    nan = PositionInput(D(1), D("NaN"), "USD", 0)
    assert sizes(co("a", nan)) == {"a": "unknown"}


def test_s401_ac12_fraction_oracle():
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


def test_s401_ac12_no_float():
    root = Path(size_v1.__file__).resolve().parent
    for path in (root / "size_v1.py", root / "wall_v1.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            assert not (
                isinstance(node, ast.Constant) and isinstance(node.value, float)
            ), path
            assert not (isinstance(node, ast.Name) and node.id == "float"), path


def test_s401_ac12_note_counts_stale_only_when_shown_reason_is_stale():
    result = size_companies(
        [co("a", pos("100")), co("mixed", pos(None), pos("100", age=6))], LIMIT
    )
    assert result.sizes["mixed"].reason == "no price stored"
    assert result.stale == 0
    assert result.note == "1 of 2 companies has no usable price"


def test_s401_ac12_note_grammar_for_one_company():
    result = size_companies([co("a", pos(None))], LIMIT)
    assert result.note == "1 of 1 company has no usable price"
    result = size_companies([co("a", pos(age=9))], LIMIT)
    assert result.note == (
        "1 of 1 company has no usable price, 1 because the price is stale"
    )


def test_s401_ac12_tiny_nonzero_share_never_shows_zero_percent():
    _, reason = size_class(Fraction(1, 10**30))
    assert reason.startswith("share of the priced total is 0.0")
    assert "is 0%" not in reason
    assert size_class(Fraction(0))[1].startswith("share of the priced total is 0%")
