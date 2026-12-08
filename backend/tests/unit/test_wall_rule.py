"""S401-AC11: the wall rule, edge by edge. Made-up numbers only (Pip's Lemonade and friends)."""

from __future__ import annotations

import ast
import random
from decimal import Decimal as D
from decimal import localcontext
from fractions import Fraction
from pathlib import Path

import pytest

from app.engine.world_rules import wall_v1
from app.engine.world_rules.wall_v1 import Figure, WallInputs, wall_for

STOCK = "stock"


def fig(value: str | None, cur: str | None = "NOK") -> Figure:
    return Figure(D(value) if value is not None else None, cur)


def debt(
    net_debt: str | None,
    ebitda: str | None,
    cover: str | None = None,
    *,
    no_interest: bool = False,
    sector: str | None = "Consumer Staples",
) -> WallInputs:
    return WallInputs(
        STOCK,
        sector,
        net_debt=fig(net_debt),
        ebitda=fig(ebitda),
        interest_cover=D(cover) if cover is not None else None,
        no_interest_paid=no_interest,
    )


def bank(equity: str | None, assets: str | None) -> WallInputs:
    return WallInputs(STOCK, "Financials", equity=fig(equity), total_assets=fig(assets))


@pytest.mark.parametrize(
    ("net_debt", "ebitda", "tier"),
    [
        ("100", "100", "granite"),  # 1x
        ("100.001", "100", "brick"),  # just past 1x
        ("250", "100", "brick"),  # 2.5x
        ("251", "100", "timber"),  # 2.51x
        ("400", "100", "timber"),  # 4x
        ("400.001", "100", "rotted"),  # just past 4x
        ("-1", "100", "basalt"),  # below zero
        ("-1", None, "basalt"),  # basalt needs no EBITDA
        ("0", "100", "basalt"),
        ("10", "0", "rotted"),  # EBITDA zero
        ("10", "-5", "rotted"),  # EBITDA negative
    ],
)
def test_s401_ac11_debt_edges(net_debt, ebitda, tier):
    assert wall_for(debt(net_debt, ebitda, "5")).tier == tier


def test_s401_ac11_zero_net_debt_says_cash_covers_all_debt():
    assert "cash covers all debt" in wall_for(debt("0", "100")).reason
    assert "cash covers all debt" in wall_for(debt("-3", "100")).reason


@pytest.mark.parametrize(
    ("cover", "tier"),
    [
        ("2.9", "brick"),
        ("2.996", "brick"),
        ("3", "granite"),
        ("-1", "brick"),
        ("5", "granite"),
    ],
)
def test_s401_ac11_cover(cover, tier):
    # 1x debt is granite; cover under 3x, negative too, drops it one tier
    assert wall_for(debt("100", "100", cover)).tier == tier


def test_s401_ac11_cover_never_below_rotted_and_basalt_never_drops():
    assert wall_for(debt("500", "100", "0.5")).tier == "rotted"
    assert wall_for(debt("401", "100", "-2")).tier == "rotted"
    assert wall_for(debt("-100", "100", "0.5")).tier == "basalt"
    assert wall_for(debt("0", "100", "-9")).tier == "basalt"
    assert wall_for(debt("250", "100", "2")).tier == "timber"
    assert wall_for(debt("400", "100", "2")).tier == "rotted"


def test_s401_ac11_cover_not_stored_and_no_interest_keep_the_tier():
    stored = wall_for(debt("100", "100", None))
    assert stored.tier == "granite" and "cover not stored" in stored.reason
    paid = wall_for(debt("100", "100", None, no_interest=True))
    assert paid.tier == "granite" and "no interest paid" in paid.reason
    # no interest paid wins even if a stale cover figure sits beside it
    both = wall_for(debt("100", "100", "0.1", no_interest=True))
    assert both.tier == "granite"


@pytest.mark.parametrize(
    ("equity", "assets", "tier"),
    [
        ("10", "100", "granite"),
        ("9.9", "100", "brick"),
        ("7", "100", "brick"),
        ("6.9", "100", "timber"),
        ("5", "100", "timber"),
        ("4.9", "100", "rotted"),
        ("0", "100", "rotted"),
        ("-1", "100", "rotted"),
    ],
)
def test_s401_ac11_bank(equity, assets, tier):
    assert wall_for(bank(equity, assets)).tier == tier


def test_s401_ac11_bank_assets_zero_or_below_unsurveyed():
    assert wall_for(bank("10", "0")).tier == "unsurveyed"
    assert wall_for(bank("10", "-5")).tier == "unsurveyed"
    assert wall_for(bank("-1", "0")).tier == "unsurveyed"


def test_s401_ac11_bank_negative_equity_is_rotted_with_reason():
    result = wall_for(bank("-1", "100"))
    assert result.tier == "rotted" and "below zero" in result.reason


def test_s401_ac11_bank_ignores_net_debt_and_never_basalt():
    inputs = WallInputs(
        STOCK,
        "Financials",
        net_debt=fig("-1000"),
        equity=fig("90"),
        total_assets=fig("100"),
    )
    assert wall_for(inputs).tier == "granite"


def test_s401_ac11_no_sector():
    result = wall_for(debt("100", "100", sector=None))
    assert (result.tier, result.reason) == ("unsurveyed", "sector not stored")
    assert wall_for(debt("100", "100", sector="")).tier == "unsurveyed"


def test_s401_ac11_fund_is_not_applicable():
    for kind in (
        "equity_etf",
        "equity_fund",
        "bond_fund",
        "money_market_fund",
        "commodity_etc",
    ):
        assert wall_for(WallInputs(kind, None)).tier == "not_applicable"
    assert wall_for(WallInputs(None, "Financials")).tier == "unsurveyed"
    assert wall_for(WallInputs("warrant", "Financials")).tier == "unsurveyed"


def test_s401_ac11_two_currencies():
    mixed = WallInputs(
        STOCK, "Energy", net_debt=fig("1", "NOK"), ebitda=fig("100", "USD")
    )
    result = wall_for(mixed)
    assert result.tier == "unsurveyed" and "two currencies" in result.reason
    # even where EBITDA would say rotted
    rotted = WallInputs(
        STOCK, "Energy", net_debt=fig("1", "NOK"), ebitda=fig("0", "USD")
    )
    assert wall_for(rotted).tier == "unsurveyed"
    mixed_bank = WallInputs(
        STOCK, "Financials", equity=fig("10", "NOK"), total_assets=fig("100", "EUR")
    )
    assert wall_for(mixed_bank).tier == "unsurveyed"
    same_case = WallInputs(
        STOCK, "Energy", net_debt=fig("1", "nok"), ebitda=fig("100", "NOK")
    )
    assert wall_for(same_case).tier == "granite"
    no_currency = WallInputs(
        STOCK, "Energy", net_debt=fig("1", None), ebitda=fig("100", "NOK")
    )
    assert wall_for(no_currency).tier == "unsurveyed"


def test_s401_ac11_each_missing_input():
    assert wall_for(debt(None, "100")).reason == "net debt not stored"
    assert wall_for(debt("100", None)).reason == "EBITDA not stored"
    assert wall_for(bank(None, "100")).reason == "equity not stored"
    assert wall_for(bank("10", None)).reason == "total assets not stored"
    for result in (
        wall_for(debt(None, None)),
        wall_for(debt("1", None)),
        wall_for(bank(None, None)),
    ):
        assert result.tier == "unsurveyed"
    nan = WallInputs(
        STOCK, "Energy", net_debt=Figure(D("NaN"), "NOK"), ebitda=fig("100")
    )
    assert wall_for(nan).tier == "unsurveyed"
    inf = WallInputs(
        STOCK, "Energy", net_debt=Figure(D("Infinity"), "NOK"), ebitda=fig("100")
    )
    assert wall_for(inf).tier == "unsurveyed"


def test_s401_ac11_reason_strings():
    assert wall_for(debt("180", "100", "5")).reason.startswith(
        "net debt is 1.8x EBITDA (brick: up to 2.5x)"
    )
    one_004 = wall_for(debt("100.4", "100"))
    assert one_004.tier == "brick" and one_004.reason.startswith(
        "net debt is 1.004x EBITDA (brick: up to 2.5x)"
    )
    zero_996 = wall_for(debt("99.6", "100"))
    assert zero_996.tier == "granite" and zero_996.reason.startswith(
        "net debt is 0.996x EBITDA (granite: up to 1x)"
    )
    assert wall_for(debt("104", "100")).reason.startswith(
        "net debt is 1.04x EBITDA (brick"
    )
    assert wall_for(debt("250", "100")).reason.startswith(
        "net debt is 2.5x EBITDA (brick: up to 2.5x)"
    )
    assert wall_for(debt("100", "100")).reason.startswith(
        "net debt is 1x EBITDA (granite: up to 1x)"
    )
    assert wall_for(debt("500", "100")).reason.startswith(
        "net debt is 5x EBITDA (rotted: above 4x)"
    )
    cover = wall_for(debt("100", "100", "2.996"))
    assert (
        "interest cover is 2.996x, under 3x, so one tier down (brick)" in cover.reason
    )
    assert "interest cover is 2.9x" in wall_for(debt("100", "100", "2.9")).reason
    assert (
        "interest cover is 3x (3x or more)" in wall_for(debt("100", "100", "3")).reason
    )
    assert (
        wall_for(bank("9.996", "100")).reason
        == "equity is 9.996% of assets (brick: 7% or more)"
    )
    assert (
        wall_for(bank("6.996", "100")).reason
        == "equity is 6.996% of assets (timber: 5% or more)"
    )
    assert (
        wall_for(bank("4.996", "100")).reason
        == "equity is 4.996% of assets (rotted: under 5%)"
    )
    assert (
        wall_for(bank("10", "100")).reason
        == "equity is 10% of assets (granite: 10% or more)"
    )
    assert (
        wall_for(bank("12.345", "100")).reason
        == "equity is 12.35% of assets (granite: 10% or more)"
    )


def test_s401_ac11_more_decimals_until_the_shown_figure_leaves_the_edge():
    assert wall_for(debt("100.04", "100")).reason.startswith(
        "net debt is 1.0004x EBITDA"
    )
    assert wall_for(debt("100.0004", "100")).reason.startswith(
        "net debt is 1.000004x EBITDA"
    )
    assert wall_for(debt("399.6", "100")).reason.startswith(
        "net debt is 3.996x EBITDA (timber"
    )


def test_s401_ac11_display_rounding_never_raises_and_never_changes_a_comparison():
    # 1/3-style figures cannot be written exactly; the verdict still comes from cross-multiplication
    third = wall_for(debt("100", "300"))
    assert third.tier == "granite" and third.reason.startswith("net debt is 0.33x")
    big = wall_for(debt("1000000000000000000000000001", "1000000000000000000000000000"))
    assert big.tier == "brick"
    # a tiny ambient precision cannot reach the rule's own contexts
    with localcontext() as ctx:
        ctx.prec = 3
        assert wall_for(debt("100.4", "100")).tier == "brick"
        assert wall_for(debt("99.6", "100")).tier == "granite"
        assert wall_for(debt("100", "100")).tier == "granite"
    # display rounding is a separate context that traps nothing, apart from the compare context
    assert wall_v1._DISPLAY is not wall_v1._COMPARE
    assert not wall_v1._DISPLAY.traps[wall_v1.Inexact]
    assert wall_v1._COMPARE.traps[wall_v1.Inexact]
    assert wall_v1.shown_figure(D(1), D(3), D(1), (D(1),)) == "0.33"
    assert wall_v1.shown_figure(D(2), D(3), D(1), (D(1),)) == "0.67"


def test_s401_ac11_compare_context_refuses_inexact_arithmetic():
    from decimal import Inexact as InexactSignal

    with pytest.raises(InexactSignal):
        wall_v1._COMPARE.multiply(D("2.5"), D("1." + "1" * 250))


def _oracle(net_debt: Fraction, ebitda: Fraction, cover: Fraction | None) -> str:
    if net_debt <= 0:
        return "basalt"
    if ebitda <= 0:
        return "rotted"
    tiers = ["granite", "brick", "timber", "rotted"]
    ratio = net_debt / ebitda
    index = (
        0 if ratio <= 1 else 1 if ratio <= Fraction(5, 2) else 2 if ratio <= 4 else 3
    )
    if cover is not None and cover < 3:
        index = min(index + 1, 3)
    return tiers[index]


def test_s401_ac11_fraction_oracle():
    rng = random.Random(401)
    cases = 0
    for _ in range(300):
        ebitda = D(rng.randint(-5, 400)) / D(rng.choice([1, 4, 8]))
        edge_pick = rng.choice([D(0), D(1), D("2.5"), D(4)])
        wobble = D(rng.randint(-2, 2)) / D(1000)
        net_debt = (edge_pick + wobble) * (ebitda if ebitda > 0 else D(10)) + D(
            rng.randint(-1, 1)
        ) / D(10000)
        cover = rng.choice([None, D("2.999"), D(3), D(-1), D(7)])
        inputs = debt(
            f"{net_debt:f}", f"{ebitda:f}", f"{cover:f}" if cover is not None else None
        )
        want = _oracle(
            Fraction(net_debt),
            Fraction(ebitda),
            Fraction(cover) if cover is not None else None,
        )
        assert wall_for(inputs).tier == want, (net_debt, ebitda, cover)
        cases += 1
    assert cases == 300


def test_s401_ac11_no_float_in_the_rule_files():
    root = Path(wall_v1.__file__).resolve().parents[1]
    for path in (
        root / "world_rules" / "wall_v1.py",
        root / "world_rules" / "size_v1.py",
        root / "tables" / "world_rules_v1.py",
    ):
        tree = ast.parse(path.read_text())
        for node in ast.walk(tree):
            assert not (
                isinstance(node, ast.Constant) and isinstance(node.value, float)
            ), path
            assert not (isinstance(node, ast.Name) and node.id == "float"), path


def test_s401_ac11_tiny_nonzero_figure_never_shows_zero():
    result = wall_for(debt("0.00001", "100"))
    assert result.reason.startswith("net debt is 0.0000")
    assert "is 0x" not in result.reason
    assert result.tier == "granite"
