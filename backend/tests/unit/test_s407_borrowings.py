"""S407-T2: borrowings, and the proof that there are none (S407-AC7). Made-up company PIP only (D-009)."""

from __future__ import annotations

import pytest

from app.facts.filings.extraction.ix_document import read_report
from tests.ix_report import report
from tests.ix_statement import (
    CURRENT,
    EQUITY,
    LONG,
    NONCURRENT,
    SHEET,
    SHORT,
    TOP,
    Y25,
    M,
    bs,
    how,
    sheet,
    st,
    value,
)


def test_s407_ac7_zero_only_when_sums_close():
    statement = st(*SHEET)
    assert value(statement, "borrowings") == 0
    assert how(statement, "borrowings") == "none printed"


@pytest.mark.parametrize(
    "body",
    [
        pytest.param(
            sheet(
                noncurrent=[
                    bs("DeferredTaxLiabilities", "100"),
                    bs("NoncurrentLiabilities", "150"),
                ]
            ),
            id="a gap of 50 in the non-current lines",
        ),
        pytest.param(
            sheet(current=[bs("CurrentLiabilities", "250")]),
            id="a subtotal with no lines",
        ),
        pytest.param(
            sheet(current=[bs("TradeAndOtherCurrentPayables", "250")]),
            id="no current subtotal",
        ),
        pytest.param([*EQUITY, *TOP[:1], *NONCURRENT, *CURRENT], id="no total assets"),
        pytest.param(
            [TOP[0], bs("Assets", "1,100"), *EQUITY, *NONCURRENT, *CURRENT],
            id="100 of liabilities outside both subtotals",
        ),
        pytest.param(
            sheet(
                noncurrent=[
                    *NONCURRENT[1:2],
                    bs("OtherNoncurrentFinancialLiabilities", "100"),
                    NONCURRENT[2],
                ]
            ),
            id="other financial liabilities may hold loans",
        ),
        pytest.param(
            sheet(
                noncurrent=[
                    *NONCURRENT[1:2],
                    bs("pip:LangsiktigGjeld", "100"),
                    NONCURRENT[2],
                ]
            ),
            id="an own line nobody can place",
        ),
        pytest.param(
            sheet(
                noncurrent=[
                    *NONCURRENT[1:2],
                    bs("pip:VendorLoan", "100"),
                    NONCURRENT[2],
                ]
            ),
            id="an own line that sounds like debt",
        ),
        pytest.param(
            sheet(more=[bs("pip:ConvertibleBondHolders", "7")]),
            id="debt named off the sheet",
        ),
        pytest.param(
            sheet(more=[bs("Borrowings", "70"), bs("Borrowings", "90")]),
            id="borrowings tagged with two values are not absent",
        ),
        pytest.param(
            sheet(more=[bs("Borrowings", "70", unit=None)]),
            id="borrowings without a currency",
        ),
        pytest.param(
            sheet(
                current=[
                    *CURRENT[:1],
                    bs(
                        "LiabilitiesIncludedInDisposalGroupsClassifiedAsHeldForSale",
                        "50",
                    ),
                    CURRENT[2],
                ]
            ),
            id="a unit for sale may hold loans",
        ),
    ],
)
def test_s407_ac7_any_doubt_is_unknown_not_zero(body):
    assert value(st(*body), "borrowings") is None


def test_s407_ac7_sums_close_within_the_printed_rounding_only():
    def nearly(total: str):
        return st(
            TOP[0],
            bs("Assets", "1,000"),
            *EQUITY,
            bs("DeferredTaxLiabilities", "100"),
            bs("NoncurrentLeaseLiabilities", "50"),
            bs("NoncurrentLiabilities", total),
            *CURRENT,
        )

    assert (
        value(nearly("151"), "borrowings") == 0
    )  # three printings, half a million each
    assert value(nearly("152"), "borrowings") is None


def test_s407_ac7_a_sheet_without_current_and_non_current():
    lines = [bs("TradeAndOtherPayables", "300"), bs("DeferredTaxLiabilities", "100")]
    assert value(st(*TOP, *EQUITY, *lines, bs("Liabilities", "400")), "borrowings") == 0
    loan = [bs("TradeAndOtherPayables", "300"), bs("LoansReceived", "100")]
    assert (
        value(st(*TOP, *EQUITY, *loan, bs("Liabilities", "400")), "borrowings")
        == 100 * M
    )


def test_s407_ac6_unclear_values_refused_negative_borrowings():
    assert (
        value(st(*TOP, bs("Borrowings", "230", extra='sign="-"')), "borrowings") is None
    )
    minus = [
        bs("LongtermBorrowings", "100", extra='sign="-"'),
        bs("DeferredTaxLiabilities", "250"),
        NONCURRENT[2],
    ]
    assert value(st(*sheet(minus)), "borrowings") is None


BEFORE = "CurrentLiabilitiesOtherThanLiabilitiesIncludedInDisposalGroupsClassifiedAsHeldForSale"

FOR_SALE = "LiabilitiesIncludedInDisposalGroupsClassifiedAsHeldForSale"


def _current_in_two_steps(trade: str) -> list[str]:
    return [
        bs("ShorttermBorrowings", "20"),
        bs("TradeAndOtherCurrentPayables", trade),
        bs(BEFORE, "240"),
        bs(FOR_SALE, "10"),
        bs("CurrentLiabilities", "250"),
    ]


def test_s407_ac7_a_current_subtotal_inside_another():
    assert (
        value(st(*sheet(current=_current_in_two_steps("220"))), "borrowings") == 20 * M
    )
    assert value(st(*sheet(current=_current_in_two_steps("120"))), "borrowings") is None


@pytest.mark.parametrize(
    "extra",
    [
        pytest.param(
            [bs("pip:GreenBond", "4"), bs("pip:GreenBond", "5")],
            id="own debt, two values",
        ),
        pytest.param([bs("BondsIssued", "60")], id="a bond off the sheet, none on it"),
        pytest.param([bs("Borrowings", "60")], id="a total off the sheet, none on it"),
        pytest.param(
            [bs("BondsIssued", "60", unit="USD")], id="a bond in another currency"
        ),
    ],
)
def test_s407_ac7_debt_off_the_sheet_unsettles_zero(extra):
    assert value(st(*SHEET), "borrowings") == 0
    assert value(st(*SHEET, *extra), "borrowings") is None


def test_s407_ac7_a_printed_zero_is_not_a_debt():
    zero = bs("Borrowings", "0")
    own = bs("pip:GreenBond", "0")
    assert value(st(*SHEET, own), "borrowings") == 0
    assert value(st(*SHEET, zero), "borrowings") == 0
    assert value(st(*TOP, zero), "borrowings") is None  # nothing on the sheet proves it


def test_s407_ac6_a_tag_without_a_readable_period_is_unclear_for_every_year():
    lost = bs("Borrowings", "60", ctx="nowhere")
    assert value(st(*SHEET, lost), "borrowings") is None
    read = read_report(report(*SHEET, lost))
    assert read.unclear(Y25) == {"ifrs-full:Borrowings"}


def test_s407_ac7_a_gap_in_the_inner_subtotal_counts():
    current = [
        bs("TradeAndOtherCurrentPayables", "120"),
        bs(BEFORE, "240"),
        bs("ShorttermBorrowings", "10"),
        bs("CurrentLiabilities", "250"),
    ]
    assert value(st(*sheet(current=current)), "borrowings") is None


# ---- borrowings that are printed --------------------------------------------------
@pytest.mark.parametrize(
    ("body", "want", "source"),
    [
        pytest.param(
            [
                *TOP,
                *EQUITY,
                bs("Borrowings", "230"),
                bs("TradeAndOtherPayables", "170"),
                bs("Liabilities", "400"),
            ],
            230,
            "tag",
            id="one total",
        ),
        pytest.param(sheet(LONG, SHORT), 130, "sum", id="both parts, leases left out"),
        pytest.param(
            sheet(LONG),
            100,
            "tag",
            id="no current part, and the current lines prove it",
        ),
        pytest.param(
            sheet(
                [
                    bs("NoncurrentPortionOfNoncurrentBondsIssued", "60"),
                    bs("NoncurrentPortionOfNoncurrentLoansReceived", "40"),
                    *NONCURRENT[1:],
                ],
                [
                    bs("ShorttermBorrowings", "10"),
                    bs("CurrentPortionOfLongtermBorrowings", "20"),
                    *SHORT[1:],
                ],
            ),
            130,
            "sum",
            id="bonds and loans on two sides",
        ),
        pytest.param(
            sheet([bs("Borrowings", "100"), *NONCURRENT[1:]], SHORT),
            130,
            "sum",
            id="the total's tag used for one side",
        ),
        pytest.param(
            sheet(LONG, SHORT, [bs("Borrowings", "130")]),
            130,
            "sum",
            id="total agrees with its parts",
        ),
        pytest.param(
            sheet([bs("pip:BorrowingsAndLeaseLiabilities", "150"), NONCURRENT[2]]),
            150,
            "tag",
            id="one line with leases",
        ),
        pytest.param(
            sheet([bs("pip:InterestBearingDebtInclLeasing", "150"), NONCURRENT[2]]),
            150,
            "tag",
            id="the same, worded differently",
        ),
        pytest.param(
            sheet(
                [
                    bs("DatedSubordinatedLiabilities", "140"),
                    bs("LongtermBorrowings", "10"),
                    NONCURRENT[2],
                ]
            ),
            150,
            "sum",
            id="subordinated debt",
        ),
        pytest.param(
            sheet(
                LONG,
                [SHORT[0], bs("OtherCurrentFinancialLiabilities", "220"), CURRENT[2]],
            ),
            130,
            "sum",
            id="other financial lines beside debt",
        ),
    ],
)
def test_s407_ac7_printed_borrowings(body, want, source):
    statement = st(*body)
    assert value(statement, "borrowings") == want * M
    assert how(statement, "borrowings") == source


@pytest.mark.parametrize(
    "body",
    [
        pytest.param(
            [*TOP, bs("Borrowings", "230")], id="a total and no sheet to check it on"
        ),
        pytest.param([*TOP, LONG[0], SHORT[0]], id="two sides and no sums"),
        pytest.param(
            sheet(
                [
                    bs("Borrowings", "100"),
                    bs("DeferredTaxLiabilities", "40"),
                    NONCURRENT[2],
                ]
            ),
            id="a total with a gap beside it",
        ),
        pytest.param(
            sheet(
                [bs("Borrowings", "100"), NONCURRENT[1], NONCURRENT[2]],
                [
                    bs("Borrowings", "100"),
                    bs("TradeAndOtherCurrentPayables", "150"),
                    CURRENT[2],
                ],
            ),
            id="the same tag and value on two sides",
        ),
        pytest.param(
            sheet(LONG, [bs("OtherCurrentFinancialLiabilities", "250"), CURRENT[2]]),
            id="current side in doubt",
        ),
        pytest.param(
            sheet(LONG, SHORT, [bs("Borrowings", "190")]), id="total and parts disagree"
        ),
        pytest.param(
            sheet(LONG, SHORT, [bs("BondsIssued", "190")]),
            id="a bond bigger than all debt",
        ),
        pytest.param(
            sheet(LONG, SHORT, [bs("pip:GreenBond", "40")]),
            id="an own bond line off the sheet",
        ),
        pytest.param(
            sheet(LONG, SHORT, [bs("BondsIssued", "60", unit="USD")]),
            id="a bond in dollars",
        ),
        pytest.param(
            sheet(LONG, SHORT, [bs("BondsIssued", "60", extra='sign="-"')]),
            id="a bond below zero",
        ),
        pytest.param(
            sheet(
                LONG,
                [
                    SHORT[0],
                    bs("pip:OtherCurrentFinancialLiabilities", "220"),
                    CURRENT[2],
                ],
            ),
            id="an own tag with an IFRS name",
        ),
    ],
)
def test_s407_ac7_half_a_debt_is_unknown(body):
    assert value(st(*body), "borrowings") is None


def test_s407_ac7_a_sum_is_as_precise_as_its_coarsest_part():
    fine = bs(
        "CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings", "30", decimals="-3"
    )
    assert st(*sheet(LONG, [fine, *SHORT[1:]])).lines["borrowings"].decimals == -6
