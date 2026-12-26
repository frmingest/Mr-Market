"""S112-T1: the returns rule and the raven's rule. Made-up years of company PIP only (D-009)."""

from __future__ import annotations

import ast
from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import pytest

from app.engine.tables import returns_record_v1 as t
from app.engine.tables import worth_v1
from app.engine.world_rules import worth_for_v1
from app.engine.world_rules.returns_record_v1 import (
    HURDLE,
    ReturnsRecord,
    fiscal_years,
    oslo_day,
    report_is_new,
    returns_record,
)
from app.engine.world_rules.worth_for_v1 import ReportedYear
from tests.worth_years import Line, year

TODAY = date(2026, 12, 25)
YEARS = (2021, 2022, 2023, 2024, 2025)
APP = Path(__file__).resolve().parents[2] / "app"


def figures(**changed: str | None) -> dict[str, Line]:
    """AC3's year: exactly 10% after tax. A figure given as None is not there."""
    said: dict[str, str | None] = {
        "operating_profit": "200",
        "living_stock_gains": "0",
        "profit_before_tax": "200",
        "income_tax": "50",
        "total_equity": "1000",
        "borrowings": "500",
        "cash": "0",
        **changed,
    }
    return {k: Line(Decimal(v)) for k, v in said.items() if v is not None}


GOOD = figures()
BAD = figures(operating_profit="199.99")


def five(*kinds: dict[str, Line], bank: bool | None = False) -> list[ReportedYear]:
    return [year(y, k, bank=bank) for y, k in zip(YEARS, kinds, strict=True)]


def steady(**changed: str | None) -> list[ReportedYear]:
    return five(*[GOOD] * 4, figures(**changed))


def judged(
    years: list[ReportedYear],
    instrument_type: str | None = "stock",
    sector: str | None = None,
    today: date = TODAY,
) -> ReturnsRecord:
    return returns_record(
        years, instrument_type=instrument_type, sector=sector, today=today
    )


def unknown(got: ReturnsRecord, reason: str, tier: str = "unknown") -> None:
    assert (got.tier, got.reason) == (tier, reason)
    assert (got.good_years, got.years, got.hurdle) == (None, None, None)


# S112-AC3 ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("good", "tier"),
    [(0, "thin"), (1, "thin"), (2, "thin"), (3, "mixed"), (4, "mixed"), (5, "strong")],
)
def test_s112_ac3_good_years_to_tier(good: int, tier: str) -> None:
    got = judged(five(*[GOOD] * good, *[BAD] * (5 - good)))
    assert got == ReturnsRecord(
        tier, good, 5, Decimal("0.10"), None, date(2025, 12, 31)
    )


def test_s112_ac3_the_hurdle_is_worth_v1s_own() -> None:
    assert HURDLE is worth_v1.HURDLE_RATE
    assert t.RULES_VERSION == "returns_record_v1"


def test_s112_ac3_exactly_ten_percent_is_good_and_a_hundredth_less_is_not() -> None:
    assert judged(steady()).good_years == 5
    assert judged(steady(operating_profit="199.99")).good_years == 4


@pytest.mark.parametrize(
    ("changed", "good"),
    [
        # 78% tax: 220 of 1,000 is left, 14.7% of 1,500 and 7.3% of 3,000
        (
            {
                "operating_profit": "1000",
                "profit_before_tax": "1000",
                "income_tax": "780",
            },
            5,
        ),
        (
            {
                "operating_profit": "1000",
                "profit_before_tax": "1000",
                "income_tax": "780",
                "total_equity": "2500",
            },
            4,
        ),
        # a refund counts as no tax: 150 of 1,500
        ({"operating_profit": "150", "income_tax": "-30"}, 5),
        ({"operating_profit": "149.99", "income_tax": "-30"}, 4),
        # tax above the whole profit
        ({"income_tax": "201"}, 4),
        # gains on living fish are taken out
        ({"operating_profit": "300", "living_stock_gains": "100"}, 5),
        ({"operating_profit": "300", "living_stock_gains": "100.01"}, 4),
        ({"operating_profit": "100", "living_stock_gains": "-100"}, 5),
        # short of the hurdle before tax: the tax cannot decide it
        ({"operating_profit": "100", "profit_before_tax": "-5"}, 4),
        ({"operating_profit": "100", "profit_before_tax": None, "income_tax": None}, 4),
        ({"operating_profit": "-100", "income_tax": None}, 4),
        ({"operating_profit": "0", "profit_before_tax": "0"}, 4),
    ],
)
def test_s112_ac3_one_years_return(changed: dict[str, str | None], good: int) -> None:
    assert judged(steady(**changed)).good_years == good


def test_s112_ac3_nothing_is_rounded_on_very_large_figures() -> None:
    big = figures(
        operating_profit="199999999999999999.9999999999",
        profit_before_tax="200000000000000000",
        income_tax="50000000000000000",
        total_equity="1000000000000000000",
        borrowings="500000000000000000",
    )
    assert judged(five(*[big] * 5)).good_years == 0


# S112-AC4 ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "kind", ["equity_etf", "equity_fund", "bond_fund", "commodity_etc", "fund"]
)
def test_s112_ac4_a_fund_has_no_record(kind: str) -> None:
    unknown(judged([], instrument_type=kind), "fund", "not_applicable")
    unknown(judged(steady(), instrument_type=kind), "fund", "not_applicable")


def test_s112_ac4_an_unknown_type_is_not_a_fund() -> None:
    assert judged(steady(), instrument_type=None).tier == "strong"


def test_s112_ac4_no_report() -> None:
    got = judged([])
    unknown(got, "no_report")
    assert got.year_end is None


def test_s112_ac4_the_newest_year_is_too_old_after_18_months() -> None:
    assert judged(steady(), today=date(2027, 6, 30)).tier == "strong"
    unknown(judged(steady(), today=date(2027, 7, 1)), "too_old")


def test_s112_ac4_newest_year_unclear() -> None:
    years = [*five(*[GOOD] * 5)[:-1], year(2025, {}, currency=None, bank=None)]
    unknown(judged(years), "newest_unclear")


def test_s112_ac4_bank_or_not_is_unknown() -> None:
    unknown(judged(five(*[GOOD] * 5, bank=None)), "class_unknown")
    # said before the stored sector is looked at
    unknown(judged(five(*[GOOD] * 5, bank=None), sector="Financials"), "class_unknown")


@pytest.mark.parametrize(
    ("bank", "sector"), [(True, None), (False, "Financials"), (True, "Energy")]
)
def test_s112_ac4_a_bank_or_insurer_has_no_record(
    bank: bool, sector: str | None
) -> None:
    got = judged(five(*[GOOD] * 5, bank=bank), sector=sector)
    unknown(got, "bank", "not_applicable")


def test_s112_ac4_a_bank_is_said_before_its_few_years() -> None:
    unknown(judged([year(2025, {}, bank=True)]), "bank", "not_applicable")


def test_s112_ac4_fewer_than_five_years() -> None:
    unknown(judged(steady()[1:]), "too_few_years")


def test_s112_ac4_a_year_is_missing() -> None:
    years = [year(y, GOOD) for y in (2020, 2021, 2023, 2024, 2025)]
    unknown(judged(years), "year_missing_or_twice")


def test_s112_ac4_a_year_is_claimed_twice() -> None:
    years = [*steady(), year(date(2024, 6, 30), GOOD)]
    unknown(judged(years), "year_missing_or_twice")


def test_s112_ac4_two_years_claiming_one_name_outside_the_five_do_not_matter() -> None:
    old = [year(date(2019, 6, 30), GOOD), year(2019, GOOD)]
    assert judged([*old, *steady()]).tier == "strong"


def test_s112_ac4_the_currency_changes() -> None:
    other = {k: replace(v, currency="USD") for k, v in GOOD.items()}
    years = [year(2021, other, currency="USD"), *five(*[GOOD] * 5)[1:]]
    unknown(judged(years), "two_currencies")


@pytest.mark.parametrize(
    "line",
    ["operating_profit", "living_stock_gains", "total_equity", "borrowings", "cash"],
)
def test_s112_ac4_a_figure_is_missing_never_zero(line: str) -> None:
    unknown(judged(steady(**{line: None})), "figure_missing")


def test_s112_ac4_a_figure_in_another_currency_or_an_unclear_year_is_missing() -> None:
    foreign = {**GOOD, "cash": Line(Decimal(0), "USD")}
    unknown(judged(five(*[GOOD] * 4, foreign)), "figure_missing")
    years = [year(2021, {}, currency=None), *five(*[GOOD] * 5)[1:]]
    unknown(judged(years), "figure_missing")


@pytest.mark.parametrize("cash", ["1500", "1500.01"])
def test_s112_ac4_no_money_in_the_business(cash: str) -> None:
    unknown(judged(steady(cash=cash)), "no_money")


@pytest.mark.parametrize(
    "changed",
    [
        {"profit_before_tax": None},
        {"income_tax": None},
        {"profit_before_tax": "0"},
        {"profit_before_tax": "-10", "income_tax": "-30"},
    ],
)
def test_s112_ac4_tax_unclear_when_it_could_decide(
    changed: dict[str, str | None],
) -> None:
    got = judged(five(*[BAD] * 4, figures(**changed)))
    unknown(got, "tax_unclear")  # never Thin
    assert got.year_end == date(2025, 12, 31)


def test_s112_ac4_the_first_reason_that_fits_is_said() -> None:
    both = steady(cash=None, total_equity="-600")
    unknown(judged(both), "figure_missing")
    money_and_tax = five(figures(income_tax=None), *[GOOD] * 3, figures(cash="1500"))
    unknown(judged(money_and_tax), "no_money")


def test_s112_ac4_the_reasons_are_a_closed_list_in_order() -> None:
    assert t.REASONS == (
        "fund",
        "no_report",
        "too_old",
        "newest_unclear",
        "class_unknown",
        "bank",
        "too_few_years",
        "year_missing_or_twice",
        "two_currencies",
        "figure_missing",
        "no_money",
        "tax_unclear",
    )


def test_s112_ac4_years_are_named_as_the_worth_rule_names_them() -> None:
    ends = [
        date(2019, 12, 31),
        date(2021, 1, 3),  # 52 weeks: 2020
        date(2021, 12, 31),
        date(2022, 6, 30),
        date(2022, 12, 31),
        date(2024, 1, 15),  # 2023
        date(2025, 1, 16),  # 2025
        date(2025, 12, 31),
    ]
    years = [year(end, GOOD) for end in ends]
    theirs = worth_for_v1._by_fiscal_year(years)
    ours = fiscal_years(years)
    assert {n: ours[n] for n in theirs} == theirs
    assert t.FISCAL_YEAR_SLACK_DAYS == worth_v1.FISCAL_YEAR_SLACK_DAYS


# S112-AC1 ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("age", "new"), [(-1, False), (0, True), (30, True), (31, False), (400, False)]
)
def test_s112_ac1_a_report_is_new_for_30_days(age: int, new: bool) -> None:
    assert report_is_new(TODAY - timedelta(days=age), TODAY) is new


def test_s112_ac1_days_are_oslo_days() -> None:
    late = datetime(2026, 3, 19, 23, 30, tzinfo=UTC)
    assert oslo_day(late) == date(2026, 3, 20)
    assert oslo_day(late.replace(tzinfo=None)) == date(2026, 3, 20)  # stored as UTC
    assert oslo_day(datetime(2026, 7, 1, 21, 30, tzinfo=UTC)) == date(2026, 7, 1)
    assert oslo_day(datetime(2026, 7, 1, 22, 30, tzinfo=UTC)) == date(2026, 7, 2)


# S112-AC7 ---------------------------------------------------------------------------------

RECORD = "app.engine.world_rules.returns_record_v1"
TABLE = "app.engine.tables.returns_record_v1"
UNTOUCHED = (
    "app.engine.world_rules.size_v1",
    "app.engine.world_rules.size_v2",
    "app.engine.world_rules.wall_v1",
    "app.engine.world_rules.wall_lines_v1",
    "app.engine.world_rules.mood_v1",
    "app.engine.world_rules.mood_change_v1",
    "app.engine.world_rules.worth_v1",
    "app.engine.world_rules.worth_for_v1",
    "app.engine.world_rules.compare_worth_v1",
    "app.engine.world_rules.what_changed_v1",
    "app.engine.world_rules.look_back_v1",
    "app.records.book",
    "app.api.book",
    "app.api.what_changed",
    "app.api.world",
    "app.world.build",
    "app.jobs.worth_step",
)


def _source(module: str) -> Path | None:
    base = APP.parent.joinpath(*module.split("."))
    for path in (base.with_suffix(".py"), base / "__init__.py"):
        if path.is_file():
            return path
    return None


def _imports(module: str) -> Iterator[str]:
    path = _source(module)
    assert path is not None, module
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom) and node.module:
            names = [node.module, *(f"{node.module}.{a.name}" for a in node.names)]
        else:
            continue
        yield from (n for n in names if n.startswith("app.") and _source(n))


@pytest.mark.parametrize("module", UNTOUCHED)
def test_s112_ac7_no_other_rule_reads_a_raven_or_a_ring(module: str) -> None:
    seen: set[str] = set()
    waiting = [module]
    while waiting:
        one = waiting.pop()
        if one not in seen:
            seen.add(one)
            waiting.extend(_imports(one))
    marks = {RECORD, TABLE, "app.records.marks_read", "app.api.marks"}
    assert seen & marks == set()
