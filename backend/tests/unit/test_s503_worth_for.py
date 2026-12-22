"""S503-T2: filed years to a worth range or one reason. Made-up company PIP only (D-009)."""

from __future__ import annotations

import inspect
import random
import re
from dataclasses import dataclass, replace
from datetime import date
from decimal import ROUND_UP, Context, Decimal, localcontext
from fractions import Fraction as F
from itertools import pairwise

import pytest

from app.engine.tables import worth_reasons_v1 as why
from app.engine.world_rules.owner_earnings_v1 import owner_earnings
from app.engine.world_rules.share_count_v1 import Split, holders_part, share_count
from app.engine.world_rules.worth_for_v1 import ReportedYear, WorthResult, worth_for
from tests.unit.test_mood_words import ET9, ROOT, _check_words

D = Decimal
M = 1_000_000
RUN = date(2026, 6, 6)
OUT = date(2026, 4, 1)
Y25 = date(2025, 12, 31)


@dataclass(frozen=True)
class Line:
    value: Decimal
    currency: str | None = "NOK"
    decimals: int | None = -6
    how: str = "tag"


def nok(millions: str, currency: str = "NOK") -> Line:
    return Line(D(millions) * M, currency)


SHARES = Line(D(10 * M), None, 0)


def eps(text: str, decimals: int | None = 2) -> Line:
    return Line(D(text), "NOK", decimals)


def lines(
    earned: str, currency: str = "NOK", **changed: Line | None
) -> dict[str, Line]:
    """Six lines that come to `earned` million: profit + 5 - 1 - 2 - 1 - 0."""
    figures: dict[str, Line | None] = {
        "profit_to_ordinary": Line((D(earned) - 1) * M, currency),
        "depreciation_and_impairment": nok("5", currency),
        "discontinued_profit": nok("1", currency),
        "capital_spending": nok("2", currency),
        "lease_payments": nok("1", currency),
        "decommissioning_payments": nok("0", currency),
        "shares": SHARES,
        **changed,
    }
    return {name: line for name, line in figures.items() if line is not None}


def year(
    end: int | date,
    filed: dict[str, Line],
    *,
    currency: str | None = "NOK",
    bank: bool | None = False,
) -> ReportedYear:
    year_end = end if isinstance(end, date) else date(end, 12, 31)
    out = date(year_end.year + 1, 4, 1) if year_end.month == 12 else OUT
    return ReportedYear(year_end, out, currency, filed, bank)


def pip(*earned: str, **newest: Line | None) -> list[ReportedYear]:
    first = 2025 - len(earned) + 1
    years = [year(first + i, lines(e)) for i, e in enumerate(earned)]
    return [*years[:-1], year(2025, lines(earned[-1], **newest))]


STEADY = ("10", "10.4", "10.8", "11.2", "11.7")


def shown(result: WorthResult) -> tuple[str, ...]:
    assert result.worth is not None, result.reason
    return str(result.worth.low), str(result.worth.middle), str(result.worth.high)


def reason(years: list[ReportedYear], run_day: date = RUN) -> str | None:
    result = worth_for(years, [], run_day)
    assert result.worth is None and result.currency is None
    return result.reason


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
BANK_LINES = {
    "profit_to_ordinary": nok("120"),
    "ordinary_equity": nok("1000"),
    "shares": SHARES,
    "basic_eps": eps("12.00"),
}


def bank(count: int = 3, **newest: Line | None) -> list[ReportedYear]:
    last = {n: x for n, x in {**BANK_LINES, **newest}.items() if x is not None}
    older = [year(2025 - i, BANK_LINES, bank=True) for i in range(1, count)]
    return [*older, year(2025, last, bank=True)]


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
        pytest.param(bank(basic_eps=None), "no earnings per share, so its holders' part of the profit is not known", id="part unknown"),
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


# ---- S503-AC3: banks and certificates ------------------------------------------------------
def test_s503_ac3_bank_and_certificates():
    ordinary = worth_for(bank(), [], RUN)
    assert shown(ordinary) == ("100", "127", "153")  # book value 100 a share
    savings = worth_for(bank(basic_eps=eps("4.80")), [], RUN)
    # 10m certificates x 4.80 = 48m of 120m: 40%. Book value 40 a certificate.
    assert shown(savings) == ("40.0", "50.7", "61.3")


@pytest.mark.parametrize(
    ("per_share", "part"),
    [("0.60", "0.05"), ("10.20", "0.85"), ("10.21", "1"), ("12.00", "1"), ("13", "1")],
)
def test_s503_ac3_the_edges_of_the_holders_part(per_share: str, part: str):
    filed = {**BANK_LINES, "basic_eps": eps(per_share)}
    count = share_count(
        filed, "NOK", year_end=Y25, published_on=OUT, splits=[], run_day=RUN
    )
    assert count is not None
    assert holders_part(filed, "NOK", count) == D(part)


def test_s503_ac3_a_split_before_publication_makes_no_savings_bank():
    # 2 for 1 in February: the report counts 10m shares on 31 December and prints 6.00 a new share.
    filed = {**BANK_LINES, "basic_eps": eps("6.00")}
    years = [year(2025 - i, filed, bank=True) for i in range(3)]
    result = worth_for(years, [Split(date(2026, 2, 2), D(2))], RUN)
    assert shown(result) == ("50.0", "63.3", "76.7")
    assert result.split_factor == 2


def test_s503_ac3_a_savings_bank_without_a_filed_count():
    # 120m over 4.80 is 25m "shares" for the whole bank: 40 of equity each, the same as above.
    filed = bank(basic_eps=eps("4.80"), shares=None)
    assert shown(worth_for(filed, [], RUN)) == ("40.0", "50.7", "61.3")


def test_s503_ac3_return_uses_the_year_before_the_window():
    # Six years: the first gives only its equity, to be the opening one of the second.
    small = {**BANK_LINES, "ordinary_equity": nok("600")}
    five = [year(2021 + i, BANK_LINES, bank=True) for i in range(5)]
    alone = worth_for(five, [], RUN)
    with_opening = worth_for([year(2020, small, bank=True), *five], [], RUN)
    assert shown(alone) == ("100", "127", "153")
    # 120 over 800 is 15%, then four times 12%: 12.6% on average.
    want = [F(100) * (F(r, 1000) - F(25, 1000)) / F(75, 1000) for r in (106, 126, 146)]
    assert [round(float(w)) for w in want] == [108, 135, 161]
    assert shown(with_opening) == ("108", "135", "161")


# ---- S503-AC12 and the share count ----------------------------------------------------------
def test_s503_ac12_split_after_and_before():
    after, before = Split(date(2026, 5, 4), D(2)), Split(date(2025, 5, 4), D(2))
    result = worth_for(pip(*STEADY), [after], RUN)
    assert shown(result) == ("7.52", "8.50", "9.60")
    assert result.split_factor == 2
    assert shown(worth_for(pip(*STEADY), [before], RUN)) == ("15.0", "17.0", "19.2")


def counted(splits: list[Split], **filed: Line) -> Decimal | None:
    count = share_count(
        {"profit_to_ordinary": nok("50"), **filed},
        "NOK",
        year_end=Y25,
        published_on=OUT,
        splits=splits,
        run_day=RUN,
    )
    return None if count is None else count.count


@pytest.mark.parametrize(
    ("day", "filed", "derived"),
    [
        (date(2025, 12, 31), 10, 10),  # the last day of the year is in the filed count
        (date(2026, 1, 1), 20, 10),
        (date(2026, 4, 1), 20, 10),  # the day of publication: in the printed figure
        (date(2026, 4, 2), 20, 20),
        (date(2026, 6, 6), 20, 20),
        (date(2026, 6, 7), 10, 10),  # not yet
    ],
)
def test_s503_ac12_which_splits_count(day: date, filed: int, derived: int):
    split = [Split(day, D(2))]
    assert counted(split, shares=SHARES) == filed * M
    assert counted(split, basic_eps=eps("5.00")) == derived * M


def test_s503_ac12_splits_multiply_and_a_reverse_split_divides():
    splits = [Split(date(2026, 5, 4), D(3)), Split(date(2026, 5, 11), D("0.1"))]
    assert counted(splits, shares=SHARES) == 3 * M
    for bad in ("0", "-1", "NaN"):
        with pytest.raises(ValueError):
            counted([Split(date(2026, 5, 4), D(bad))], shares=SHARES)


@pytest.mark.parametrize(
    ("per_share", "decimals", "count"),
    [
        pytest.param("0.50", 2, 100, id="moves it by exactly 1%"),
        pytest.param("0.49", 2, None, id="moves it by more"),
        pytest.param("5", 0, None, id="a whole number"),
        pytest.param("50", 0, 1, id="a large whole number"),
        pytest.param(
            "5.25", None, "9.523809523", id="called exact: two digits printed"
        ),
        pytest.param(
            "5.0", None, None, id="called exact: no digit after the point shown"
        ),
        pytest.param("0", 2, None, id="nothing earned"),
        pytest.param("-5.00", 2, None, id="a loss"),
    ],
)
def test_s503_ac4_a_count_from_a_coarse_figure_is_no_count(
    per_share: str, decimals: int | None, count: int | str | None
):
    got = counted([], basic_eps=eps(per_share, decimals))
    if count is None:
        assert got is None
    else:
        assert got is not None and abs(got - D(count) * M) < 1


def test_s503_ac4_a_bad_filed_count_is_not_replaced_by_a_guess():
    for bad in ("0", "-1", "NaN"):
        assert (
            counted([], shares=replace(SHARES, value=D(bad)), basic_eps=eps("5.00"))
            is None
        )
    dollars = Line(D("5.00"), "USD", 2)
    assert counted([], basic_eps=dollars) is None


# ---- a second route over many made-up companies --------------------------------------------
def test_s503_ac3_two_routes_agree_on_many_made_up_banks():
    rng = random.Random(503)
    for _ in range(300):
        equity = [rng.randint(500, 1500) for _ in range(5)]
        profit = [rng.randint(50, 200) for _ in range(5)]
        part = F(rng.randint(6, 84), 100)
        per_share = F(profit[-1]) * part / 10
        if per_share.denominator not in (1, 2, 4, 5, 10, 20, 25, 50, 100):
            continue
        years = [
            year(
                2021 + i,
                {
                    "profit_to_ordinary": nok(str(profit[i])),
                    "ordinary_equity": nok(str(equity[i])),
                    "shares": SHARES,
                    "basic_eps": eps(
                        str(D(per_share.numerator) / per_share.denominator)
                    ),
                },
                bank=True,
            )
            for i in range(5)
        ]
        means = [
            F(equity[0]),
            *(F(a + b, 2) for a, b in pairwise(equity)),
        ]
        average = sum((F(p) / m for p, m in zip(profit, means, strict=True)), F(0)) / 5
        result = worth_for(years, [], RUN)
        if average <= F(45, 1000):
            assert result.reason == why.RETURN_TOO_LOW
            continue
        book = F(equity[-1]) * part / 10
        want = book * (min(average, F(1, 5)) - F(25, 1000)) / F(75, 1000)
        assert result.worth is not None
        assert abs(F(result.worth.middle) / want - 1) <= F(5, 1000)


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
    assert len(fixed) == 14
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


def test_s503_ac3_holders_of_exactly_five_percent_get_a_range():
    assert worth_for(bank(basic_eps=eps("0.60")), [], RUN).worth is not None


def test_s503_ac12_a_split_after_publication_leaves_the_holders_part_alone():
    split = [Split(date(2026, 5, 4), D(2))]
    result = worth_for(bank(basic_eps=eps("4.80")), split, RUN)
    assert shown(result) == ("20.0", "25.3", "30.7")  # half of 40.0, 50.7 and 61.3
