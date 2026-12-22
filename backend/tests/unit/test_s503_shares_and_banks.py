"""S503-T2: banks, certificates, splits and the share count. Made-up company PIP only (D-009)."""

from __future__ import annotations

import random
from dataclasses import replace
from datetime import date
from decimal import Decimal
from fractions import Fraction as F
from itertools import pairwise

import pytest

from app.engine.tables import worth_reasons_v1 as why
from app.engine.world_rules.share_count_v1 import Split, holders_part, share_count
from app.engine.world_rules.worth_for_v1 import ReportedYear, worth_for
from tests.worth_years import (
    BANK_LINES,
    OUT,
    RUN,
    SHARES,
    STEADY,
    Y25,
    D,
    Line,
    M,
    bank,
    eps,
    nok,
    pip,
    reason,
    shown,
    year,
)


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


def test_s503_ac3_holders_of_exactly_five_percent_get_a_range():
    assert worth_for(bank(basic_eps=eps("0.60")), [], RUN).worth is not None


def test_s503_ac12_a_split_after_publication_leaves_the_holders_part_alone():
    split = [Split(date(2026, 5, 4), D(2))]
    result = worth_for(bank(basic_eps=eps("4.80")), split, RUN)
    assert shown(result) == ("20.0", "25.3", "30.7")  # half of 40.0, 50.7 and 61.3


@pytest.mark.parametrize(
    "before",
    [
        pytest.param([year(2022, {**BANK_LINES, "ordinary_equity": SHARES}, bank=True)], id="no clear equity"),
        pytest.param([year(2022, {}, currency=None, bank=None)], id="no clear balance sheet"),
        pytest.param([year(2022, {"ordinary_equity": nok("2000", "USD")}, currency="USD", bank=True)], id="another currency"),
        pytest.param([year(2022, BANK_LINES, bank=True), year(date(2022, 6, 30), BANK_LINES, bank=True)], id="claimed twice"),
    ],
)  # fmt: skip
def test_s503_ac3_an_unclear_opening_equity_is_not_the_closing_one(
    before: list[ReportedYear],
):
    # 2023 has no return then, and 2022 none either: two years are left.
    assert reason([*before, *bank()]) == why.too_few(2, 5)


@pytest.mark.parametrize("dollar_years", [(2024,), (2023, 2024), (2023,), (2022,)])
def test_s503_ac4_a_bank_that_changed_currency_is_told_so(
    dollar_years: tuple[int, ...],
):
    dollars = {**BANK_LINES, "profit_to_ordinary": nok("12", "USD"), "ordinary_equity": nok("100", "USD")}  # fmt: skip
    years = [
        year(y, dollars, currency="USD", bank=True)
        if y in dollar_years
        else year(y, BANK_LINES, bank=True)
        for y in range(2021, 2026)
    ]
    assert reason(years) == why.TWO_CURRENCIES
