"""S407-T3: statement lines to wall lines, and the 18-month limit. Made-up company PIP (D-009)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import ROUND_UP, Context, Decimal, localcontext

import pytest

from app.engine.tables import filings_v1 as t
from app.engine.world_rules.wall_lines_v1 import (
    UNKNOWN,
    WALL_KINDS,
    WallLine,
    last_good_day,
    too_old,
    wall_lines,
)
from app.engine.world_rules.wall_v1 import Figure, WallInputs, wall_for
from tests.ix_statement import Y25, M, bs, flow, st


@dataclass(frozen=True)
class Stored:
    value: Decimal
    currency: str | None = "NOK"
    how: str = "tag"


def pip(**changed: str | Stored | None) -> dict[str, Stored]:
    """AC2's figures, NOK million. None takes a line away."""
    figures: dict[str, str | Stored | None] = {
        "borrowings": "230",
        "cash": "50",
        "operating_profit": "70",
        "depreciation_and_impairment": "30",
        "living_stock_gains": "0",
        "interest_expense": "10",
        "interest_paid": "9",
        "total_equity": "400",
        "total_assets": "1000",
    }
    figures.update(changed)
    return {
        name: x if isinstance(x, Stored) else Stored(Decimal(x))
        for name, x in figures.items()
        if x is not None
    }


def wall(kind: str, **changed: str | Stored | None) -> Decimal | None:
    return wall_lines(pip(**changed), False)[kind].value


USD = Stored(Decimal(5), "USD")


def test_s407_ac5_every_wall_line_is_given_and_a_missing_one_is_unknown() -> None:
    assert wall_lines({}, None) == dict.fromkeys(WALL_KINDS, UNKNOWN)
    lines = wall_lines(pip(depreciation_and_impairment=None), False)
    assert tuple(lines) == WALL_KINDS
    assert lines["ebitda"] == UNKNOWN
    assert lines["net_debt"] == WallLine(Decimal(180), "NOK")


def test_s407_ac5_the_figures_of_the_spec_give_its_brick_wall() -> None:
    lines = wall_lines(pip(), False)

    def figure(kind: str) -> Figure:
        return Figure(lines[kind].value, lines[kind].currency)

    result = wall_for(
        WallInputs(
            "stock",
            "Industrials",
            net_debt=figure("net_debt"),
            ebitda=figure("ebitda"),
            interest_cover=lines["interest_cover"].value,
            no_interest_paid=lines["no_interest_paid"].value == 1,
        )
    )
    assert (result.tier, result.reason) == (
        "brick",
        "net debt is 1.8x EBITDA (brick: up to 2.5x); interest cover is 7x (3x or more)",
    )


@pytest.mark.parametrize("part", ["borrowings", "cash"])
def test_s407_ac5_net_debt_needs_both_parts_in_one_currency(part: str) -> None:
    assert wall("net_debt") == 180
    assert wall("net_debt", cash="250") == -20
    assert wall("net_debt", **{part: None}) is None
    assert wall("net_debt", **{part: USD}) is None


@pytest.mark.parametrize(
    "part", ["operating_profit", "depreciation_and_impairment", "living_stock_gains"]
)
def test_s407_ac5_ebitda_needs_all_three_parts_in_one_currency(part: str) -> None:
    assert wall("ebitda") == 100
    assert wall("ebitda", living_stock_gains="15") == 85
    assert wall("ebitda", living_stock_gains="-15") == 115
    assert wall("ebitda", operating_profit="-70") == -40
    assert wall("ebitda", **{part: None}) is None
    assert wall("ebitda", **{part: USD}) is None


@pytest.mark.parametrize(
    ("changed", "cover"),
    [
        pytest.param({}, "7", id="expense before payment"),
        pytest.param({"interest_expense": None}, "7.7777777777", id="only a payment"),
        pytest.param({"operating_profit": "20", "interest_expense": "3"}, "6.6666666666", id="down"),
        pytest.param({"operating_profit": "-20", "interest_expense": "3"}, "-6.6666666667", id="down below zero"),
        pytest.param({"operating_profit": "2999999999999999", "interest_expense": "1000000000000000"}, "2.9999999999", id="never lifted onto 3x"),
        pytest.param({"interest_expense": "0"}, None, id="nothing to cover"),
        pytest.param({"interest_expense": "-10"}, None, id="below zero"),
        pytest.param({"interest_expense": None, "interest_paid": None}, None, id="none known"),
        pytest.param({"interest_expense": None, "interest_paid": "0"}, None, id="nothing paid"),
        pytest.param({"interest_expense": USD}, None, id="another currency"),
        pytest.param({"operating_profit": None}, None, id="no profit known"),
        pytest.param({"operating_profit": "100000000000000000", "interest_expense": "0.01"}, None, id="too big to store"),
    ],
)  # fmt: skip
def test_s407_ac5_interest_cover(
    changed: dict[str, str | None], cover: str | None
) -> None:
    line = wall_lines(pip(**changed), False)["interest_cover"]
    assert line == (UNKNOWN if cover is None else WallLine(Decimal(cover)))


@pytest.mark.parametrize(
    ("expense", "paid", "flag"),
    [
        ("0", "0", 1),
        ("0", None, 1),
        ("0", "9", None),  # the report says both
        ("10", None, 0),
        ("10", "0", 0),
        (None, "9", 0),
        (None, "0", None),  # no expense tagged: not a tagged zero
        (None, None, None),
    ],
)
def test_s407_ac5_no_interest_paid_only_for_a_tagged_zero_expense(
    expense: str | None, paid: str | None, flag: int | None
) -> None:
    assert (
        wall("no_interest_paid", interest_expense=expense, interest_paid=paid) == flag
    )


def test_s407_ac5_equity_assets_and_class() -> None:
    lines = wall_lines(pip(total_equity="-5"), True)
    assert lines["equity"] == WallLine(Decimal(-5), "NOK")
    assert lines["total_assets"] == WallLine(Decimal(1000), "NOK")
    assert lines["bank_or_insurer"] == WallLine(Decimal(1))
    assert wall_lines(pip(), False)["bank_or_insurer"] == WallLine(Decimal(0))
    assert wall_lines(pip(), None)["bank_or_insurer"] == UNKNOWN
    assert wall("equity", total_equity=None) is None
    assert wall("total_assets", total_assets=Stored(Decimal(9), None)) is None


@pytest.mark.parametrize("bad", ["NaN", "Infinity", "1E+18"])
def test_s407_ac5_a_figure_that_cannot_be_stored_is_unknown(bad: str) -> None:
    lines = wall_lines(pip(**dict.fromkeys(pip(), bad)), False)
    kinds = ("net_debt", "ebitda", "interest_cover", "equity", "total_assets")
    assert all(lines[kind] == UNKNOWN for kind in kinds)
    assert lines["no_interest_paid"] == UNKNOWN
    big = "900000000000000000"
    assert wall("ebitda", operating_profit=big, depreciation_and_impairment=big) is None


def test_s407_ac5_the_ambient_decimal_setting_changes_nothing() -> None:
    figures = pip(borrowings="230123456789.0123456789", interest_expense="7")
    before = wall_lines(figures, False)
    with localcontext(Context(prec=3, rounding=ROUND_UP)):
        assert wall_lines(figures, False) == before
    assert before["net_debt"].value == Decimal("230123456739.0123456789")


def test_s407_ac5_lines_read_from_a_report_are_accepted() -> None:
    statement = st(
        flow("ProfitLossFromOperatingActivities", "70"),
        flow("InterestExpense", "10"),
        bs("Assets", "1,000"),
        bs("Equity", "600"),
    )
    lines = wall_lines(statement.lines, statement.bank_or_insurer)
    assert lines["interest_cover"] == WallLine(Decimal(7))
    assert lines["equity"] == WallLine(Decimal(600 * M), "NOK")
    assert lines["net_debt"] == UNKNOWN


@pytest.mark.parametrize(
    ("year_end", "last"),
    [
        (Y25, date(2027, 6, 30)),
        (date(2024, 6, 30), date(2025, 12, 30)),
        (date(2024, 8, 31), date(2026, 2, 28)),
        (date(2022, 8, 31), date(2024, 2, 29)),
        (date(2025, 1, 31), date(2026, 7, 31)),
    ],
)
def test_s407_ac13_eighteen_months_and_a_day(year_end: date, last: date) -> None:
    assert t.MAX_AGE_MONTHS == 18
    assert last_good_day(year_end) == last
    assert not too_old(year_end, year_end)
    assert not too_old(year_end, last)
    assert too_old(year_end, date.fromordinal(last.toordinal() + 1))


def test_s407_ac5_amounts_without_a_currency_give_nothing() -> None:
    bare = {name: Stored(line.value, None) for name, line in pip().items()}
    lines = wall_lines(bare, False)
    assert lines["interest_cover"] == lines["ebitda"] == lines["net_debt"] == UNKNOWN


@pytest.mark.parametrize(
    ("stand_in", "paid", "cover", "flag"),
    [
        (
            "5",
            "40",
            "1.75",
            0,
        ),  # the payment shows more interest than the borrowings line
        ("5", "2", "14", 0),
        ("5", None, "14", 0),
        ("0", None, None, None),  # nothing on borrowings is not "no interest"
        ("0", "0", None, None),
        ("0", "7", "10", 0),
    ],
)
def test_s407_ac5_interest_on_borrowings_may_be_only_a_part(
    stand_in: str, paid: str | None, cover: str | None, flag: int | None
) -> None:
    part = Stored(Decimal(stand_in), how="stand-in")
    lines = wall_lines(pip(interest_expense=part, interest_paid=paid), False)
    assert lines["interest_cover"].value == (None if cover is None else Decimal(cover))
    assert lines["no_interest_paid"].value == flag
    mixed = wall_lines(pip(interest_expense=part, interest_paid=USD), False)
    assert mixed["interest_cover"] == UNKNOWN
