"""S503-T2: filed years to a worth range or one reason. Made-up company PIP only (D-009)."""

from __future__ import annotations

import inspect
import re
from datetime import date
from decimal import ROUND_UP, Context, localcontext

import pytest

from app.engine.tables import worth_reasons_v1 as why
from app.engine.world_rules.owner_earnings_v1 import owner_earnings
from app.engine.world_rules.share_count_v1 import Split
from app.engine.world_rules.worth_for_v1 import ReportedYear, worth_for
from tests.unit.test_mood_words import ET9, ROOT, _check_words
from tests.worth_years import (
    BANK_LINES,
    RUN,
    STEADY,
    Y25,
    D,
    Line,
    M,
    bank,
    eps,
    lines,
    nok,
    pip,
    reason,
    shown,
    year,
)


# ---- the same answers as the spec, from statement lines -------------------------------------
def test_s503_ac1_from_statement_lines():
    result = worth_for(pip(*STEADY), [], RUN)
    assert shown(result) == ("15.0", "17.0", "19.2")
    assert (result.reason, result.year_end) == (None, Y25)
    assert (result.currency, result.split_factor) == ("NOK", 1)
    backwards = worth_for(pip(*STEADY)[::-1], [], RUN)
    assert backwards == result
    with localcontext(Context(prec=4, rounding=ROUND_UP)):
        assert worth_for(pip(*STEADY), [], RUN) == result


def test_s503_ac4_an_unclear_middle_year_does_not_restart_the_growth_count():
    """2023 has no clear balance sheet: left out, and 2021 to 2025 is still a span of four years."""
    years = pip(*STEADY)
    years[2] = year(2023, {}, currency=None, bank=None)
    assert shown(worth_for(years, [], RUN)) == ("15.0", "17.0", "19.2")


def test_s503_ac1_owner_earnings_by_hand():
    figures = {
        "profit_to_ordinary": nok("100"),
        "discontinued_profit": nok("-7"),
        "depreciation_and_impairment": nok("30"),
        "capital_spending": nok("45"),
        "lease_payments": nok("8"),
        "decommissioning_payments": nok("3"),
    }
    assert owner_earnings(figures, "NOK") == 81 * M
    for name in figures:
        rest = {n: line for n, line in figures.items() if n != name}
        assert owner_earnings(rest, "NOK") is None, name
        mixed = {**figures, name: nok("1", "USD")}
        assert owner_earnings(mixed, "NOK") is None, name
        assert owner_earnings({**figures, name: Line(D("NaN"))}, "NOK") is None


def test_s503_ac4_a_payment_nobody_made_is_no_gap():
    none_paid = Line(D(0), "NOK", None, "none printed")
    years = pip(*STEADY, decommissioning_payments=none_paid)
    assert shown(worth_for(years, [], RUN)) == ("15.0", "17.0", "19.2")


# ---- S503-AC4: every reason --------------------------------------------------------------
USD_YEAR = year(2024, lines("11", "USD"), currency="USD")


@pytest.mark.parametrize(
    ("years", "want"),
    [
        pytest.param([], "no yearly report read yet", id="no report"),
        pytest.param(pip("10", "11"), "only 2 of 5 years have full figures", id="two years"),
        pytest.param([*pip("9", "10", "11")[1:], year(2020, lines("9"))], "only 2 of 5 years have full figures", id="an old third year"),
        pytest.param([year(2023, lines("9", lease_payments=None)), *pip("10", "11")], "only 2 of 5 years have full figures", id="an unusable third year"),
        pytest.param(pip(*STEADY, capital_spending=None), "the newest year has no full figures", id="a line missing"),
        pytest.param([*pip(*STEADY)[:-1], year(2025, {}, currency=None, bank=None)], "the newest year has no full figures", id="nothing clear"),
        pytest.param(pip("10", "11", "-1"), "the newest year made no profit for its owners", id="a loss"),
        pytest.param(pip("-3", "0", "1"), "the middle of its years is no profit for its owners", id="median zero"),
        pytest.param([year(2023, lines("10")), USD_YEAR, *pip("12")], "its reports are in two currencies", id="two currencies"),
        pytest.param(pip(*STEADY, shares=None), "no share count", id="no share count"),
        pytest.param([*pip(*STEADY)[:-1], year(2025, lines("12"), bank=None)], "the newest report does not show if it is a bank or insurer", id="class unknown"),
        pytest.param(bank(ordinary_equity=nok("0")), "its equity is zero or below", id="no equity"),
        pytest.param(bank(ordinary_equity=nok("-5")), "its equity is zero or below", id="equity below zero"),
        pytest.param(bank(ordinary_equity=None), "the newest year has no full figures", id="equity unknown"),
        pytest.param(bank(2), "only 2 of 5 years have full figures", id="a young bank"),
        pytest.param(bank(shares=None, basic_eps=None), "no share count", id="a bank without shares"),
        pytest.param(bank(basic_eps=None), "its holders' part of the profit is not known", id="part unknown"),
        pytest.param(bank(basic_eps=eps("0.59")), "its holders own under 5% of the profit", id="a tiny part"),
        pytest.param([year(2023 + i, {**BANK_LINES, "profit_to_ordinary": nok("45"), "basic_eps": eps("4.50")}, bank=True) for i in range(3)], "its return on equity is too low to judge", id="low return"),
    ],
)  # fmt: skip
def test_s503_ac4_no_range_reasons(years: list[ReportedYear], want: str):
    assert reason(years) == want


def test_s503_ac4_a_report_past_its_age_gives_no_range():
    years = pip(*STEADY)
    assert worth_for(years, [], date(2027, 6, 30)).worth is not None
    late = "last yearly report is for 2025-12-31, too old"
    assert reason(years, date(2027, 7, 1)) == late


def test_s503_ac4_an_unused_year_in_another_currency_does_no_harm():
    odd = year(2022, lines("9", "USD", lease_payments=None), currency="USD")
    assert worth_for([odd, *pip("10", "11", "12")], [], RUN).worth is not None


def test_s503_ac4_two_years_that_claim_one_fiscal_year_are_not_used():
    twice = year(date(2024, 6, 30), lines("50"))
    assert reason([twice, *pip("10", "11", "12")]) == why.too_few(2, 5)


def test_s503_ac1_a_52_week_year_keeps_its_own_name():
    # Ends 2 January 2023, 1 January 2024, 30 December 2024: three years, not two in one.
    ends = (date(2023, 1, 2), date(2024, 1, 1), date(2024, 12, 30))
    years = [year(end, lines(e)) for end, e in zip(ends, STEADY, strict=False)]
    assert worth_for(years, [], RUN).worth is not None


# ---- S503-AC5 and AC13 ----------------------------------------------------------------------
def test_s503_ac5_rule_takes_no_price():
    assert list(inspect.signature(worth_for).parameters) == [
        "years",
        "splits",
        "run_day",
    ]
    fields = set(ReportedYear.__dataclass_fields__) | set(Split.__dataclass_fields__)
    assert fields == {"year_end", "published_on", "currency", "lines", "bank_or_insurer", "day", "ratio"}  # fmt: skip


def test_s503_ac13_words():
    fixed = {v for k, v in vars(why).items() if k.isupper() and isinstance(v, str)}
    assert len(fixed) == 15
    said = fixed | {why.too_old(Y25), why.too_few(2, 5)}
    check = _check_words()
    words = ROOT / "docs" / "compliance" / "banned-words.txt"
    allow, banned = check.load_rules(words.read_text(encoding="utf-8"))
    for text in said:
        assert check.lint_string(text, allow, banned) == [], text
        assert not ET9.search(text), text
        assert not re.search(r"PIP|DEMO|NOK", text), text
        assert len(text) <= 200  # what the stored column holds (S503 plan, "Data")


def test_s503_ac4_a_sixth_year_in_another_currency_does_no_harm():
    sixth = year(2020, lines("9", "USD"), currency="USD")
    assert shown(worth_for([sixth, *pip(*STEADY)], [], RUN)) == ("15.0", "17.0", "19.2")


def test_s503_ac4_wear_of_stopped_operations_is_not_added_twice():
    whole = Line(D(5 * M), how="stand-in")
    assert owner_earnings(lines("10", depreciation_and_impairment=whole), "NOK") is None
    nothing = lines(
        "10", depreciation_and_impairment=whole, discontinued_profit=nok("0")
    )
    assert owner_earnings(nothing, "NOK") == 11 * M
