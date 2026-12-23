"""S407-T2: from tagged facts to statement lines. Made-up company PIP only (D-009)."""

from __future__ import annotations

from decimal import Decimal

import pytest

from app.facts.filings.extraction.ifrs_statement import read_statement
from app.facts.filings.extraction.ix_document import read_report
from tests.ix_report import report
from tests.ix_statement import (
    FLOWS,
    INCOME,
    SHEET,
    SHORT,
    TOP,
    Y24,
    Y25,
    M,
    bs,
    flow,
    one,
    st,
    value,
)


def test_s407_ac6_unclear_values_refused_two_currencies():
    usd = st(*TOP, bs("LongtermBorrowings", "100", unit="USD"), SHORT[0])
    assert value(usd, "borrowings") is None
    mixed = st(*TOP, flow("ProfitLossFromOperatingActivities", "70", unit="USD"))
    assert mixed.currency == "NOK"
    assert value(mixed, "operating_profit") is None


@pytest.mark.parametrize(
    ("lines", "want"),
    [
        pytest.param(
            [
                bs("DepositsFromCustomers", "700"),
                bs("LoansAndAdvancesToCustomers", "800"),
            ],
            True,
            id="bank",
        ),
        pytest.param(
            [bs("InsuranceContractsIssuedThatAreLiabilities", "500")],
            True,
            id="insurer",
        ),
        pytest.param([], False, id="neither"),
        pytest.param(
            [bs("InsuranceContractsIssuedThatAreLiabilities", "0")],
            False,
            id="a printed zero",
        ),
        pytest.param(
            [bs("DepositsFromCustomers", "700")], None, id="deposits, no loans"
        ),
        pytest.param(
            [bs("pip:CustomerDeposits", "700")],
            None,
            id="an own tag that sounds like it",
        ),
        pytest.param(
            [
                bs("DepositsFromCustomers", "7"),
                bs("DepositsFromCustomers", "9"),
                bs("LoansAndAdvancesToCustomers", "800"),
            ],
            None,
            id="deposits with two values",
        ),
    ],
)
def test_s407_ac3_class_from_balance_sheet(lines, want):
    statement = st(*SHEET, *lines)
    assert statement.bank_or_insurer is want
    if want is not False:
        assert "borrowings" not in statement.lines


def test_s407_ac3_no_balance_sheet_no_class():
    assert st(TOP[0]).bank_or_insurer is None


def test_s407_ac6_wear_and_impairment():
    line = "depreciation_and_impairment"
    both = "DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss"
    loss = "ImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss"
    wear = "DepreciationAndAmortisationExpense"
    assert one(line, flow(both, "30")) == (30, "tag")
    assert one(line, flow(both, "30"), flow(wear, "25"), flow(loss, "5")) == (
        30,
        "tag",
    )
    assert one(line, flow(wear, "25"), flow(loss, "5")) == (30, "sum")
    assert one(line, flow(wear, "25"), flow(loss, "5", extra='sign="-"')) == (
        20,
        "sum",
    )
    assert one(line, flow(wear, "25", extra='sign="-"')) == (25, "tag")
    assert one(
        line, flow("DepreciationExpense", "20"), flow("AmortisationExpense", "3")
    ) == (23, "sum")
    assert one(
        line, flow("AdjustmentsForDepreciationAndAmortisationExpense", "24")
    ) == (24, "stand-in")
    assert one(line, flow("DepreciationExpense", "20")) == (20, "stand-in")
    assert one(line, flow(wear, "25"), flow(loss, "5"), flow(loss, "6")) == (
        None,
        None,
    )
    assert one(line, flow(both, "30", extra='sign="-"')) == (None, None)
    assert one(line) == (None, None)


def test_s407_ac6_interest():
    assert one(
        "interest_expense",
        flow("InterestExpense", "10"),
        flow("InterestExpenseOnBorrowings", "7"),
    ) == (10, "tag")
    assert one("interest_expense", flow("InterestExpenseOnBorrowings", "7")) == (
        7,
        "stand-in",
    )
    assert one("interest_expense", flow("InterestExpense", "0")) == (0, "tag")
    paid = [
        flow("InterestPaidClassifiedAsOperatingActivities", "6"),
        flow("InterestPaidClassifiedAsFinancingActivities", "3", extra='sign="-"'),
    ]
    assert one("interest_paid", *paid) == (9, "sum")
    assert one("interest_paid", paid[0]) == (6, "tag")


def test_s407_ac6_profit_and_equity_of_ordinary_holders():
    ordinary = "ProfitLossAttributableToOrdinaryEquityHoldersOfParentEntity"
    owners, others = (
        "ProfitLossAttributableToOwnersOfParent",
        "ProfitLossAttributableToNoncontrollingInterests",
    )
    line = "profit_to_ordinary"
    assert one(
        line, flow(ordinary, "44"), flow(owners, "47"), flow("ProfitLoss", "50")
    ) == (44, "tag")
    assert one(line, flow(owners, "47"), flow("ProfitLoss", "50")) == (47, "tag")
    assert one(line, flow("ProfitLoss", "50"), flow(others, "3")) == (47, "sum")
    assert one(line, flow("ProfitLoss", "50")) == (50, "tag")
    assert one(line, flow("ProfitLoss", "50"), bs("NoncontrollingInterests", "20")) == (
        None,
        None,
    )
    assert one(line, flow(owners, "47"), bs("OtherEquityInterest", "100")) == (
        None,
        None,
    )
    assert one(line, flow(owners, "47"), flow("pip:DividendsToHybridOwners", "4")) == (
        None,
        None,
    )

    line = "ordinary_equity"
    mine = bs("EquityAttributableToOwnersOfParent", "580")
    assert one(line, mine, bs("Equity", "600")) == (580, "tag")
    assert one(line, mine, bs("OtherEquityInterest", "100")) == (None, None)
    assert one(line, bs("Equity", "600"), bs("NoncontrollingInterests", "20")) == (
        580,
        "sum",
    )
    assert one(line, bs("Equity", "600")) == (600, "tag")
    assert one(line, mine, bs("pip:HybridCapital", "100")) == (None, None)
    assert one(line, bs("Equity", "600"), flow(others, "3")) == (None, None)
    assert one("total_equity", mine, bs("Equity", "600")) == (600, "tag")


def test_s407_ac6_shares_and_earnings_per_share():
    body = [
        *TOP,
        bs(
            "NumberOfSharesOutstanding", "9,900,000", unit="sh", scale="0", decimals="0"
        ),
        bs("NumberOfSharesIssued", "10,000,000", unit="sh", scale="0", decimals="0"),
        flow("BasicEarningsLossPerShare", "4.95", unit="eps", scale="0", decimals="2"),
    ]
    statement = st(*body)
    shares, eps = statement.lines["shares"], statement.lines["basic_eps"]
    assert (shares.value, shares.currency, shares.how) == (9_900_000, None, "tag")
    assert (eps.value, eps.currency, eps.decimals) == (Decimal("4.95"), "NOK", 2)
    issued = st(*TOP, body[3]).lines["shares"]
    assert (issued.value, issued.how) == (10_000_000, "stand-in")


def test_s407_ac6_plain_lines_and_their_rounding():
    statement = st(
        *SHEET,
        bs("CashAndCashEquivalents", "50"),
        flow("ProfitLossFromOperatingActivities", "70"),
        flow("GainsLossesOnFairValueAdjustmentBiologicalAssets", "6", extra='sign="-"'),
    )
    assert value(statement, "cash") == 50 * M
    assert value(statement, "operating_profit") == 70 * M
    assert value(statement, "living_stock_gains") == -6 * M
    assert value(statement, "total_assets") == 1_000 * M
    assert statement.lines["cash"].decimals == -6
    assert statement.currency == "NOK"


def test_s407_ac6_another_years_line_is_never_borrowed():
    body = [
        *TOP,
        flow("ProfitLoss", "48", ctx="y24"),
        bs("Assets", "990", ctx="e24"),
        flow("DepreciationAndAmortisationExpense", "28", ctx="y24"),
    ]
    assert "depreciation_and_impairment" not in st(*body).lines
    assert value(st(*body, year=Y24), "depreciation_and_impairment") == 28 * M


def test_s407_ac6_a_year_total_is_not_a_closing_balance():
    assert "total_assets" not in st(TOP[0], flow("Assets", "1,000")).lines
    assert (
        "operating_profit"
        not in st(*TOP, bs("ProfitLossFromOperatingActivities", "70")).lines
    )


def test_s407_ac6_no_currency_no_lines():
    statement = st(TOP[0])
    assert statement.currency is None and statement.lines == {}


def test_s407_ac3_unclear_hints():
    twice = [bs("InsuranceContractsThatAreLiabilities", x) for x in ("5", "6")]
    assert st(*SHEET, *twice).bank_or_insurer is None


def test_s407_ac6_a_printed_zero_hybrid_changes_nothing():
    body = [
        flow("ProfitLossAttributableToOwnersOfParent", "47"),
        bs("OtherEquityInterest", "0"),
    ]
    assert one("profit_to_ordinary", *body) == (47, "tag")


@pytest.mark.parametrize(
    ("line", "body"),
    [
        ("shares", bs("NumberOfSharesOutstanding", "9", unit="sh", extra='sign="-"')),
        ("cash", bs("CashAndCashEquivalents", "9", extra='sign="-"')),
        (
            "depreciation_and_impairment",
            flow(
                "AdjustmentsForDepreciationAndAmortisationExpenseAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss",
                "9",
                extra='sign="-"',
            ),
        ),
    ],
)
def test_s407_ac6_unclear_values_refused_below_zero(line, body):
    assert line not in st(*TOP, body).lines


def test_s407_ac6_assets_tagged_as_a_flow_give_no_statement():
    assert (
        st(
            TOP[0],
            flow("Assets", "1,000"),
            flow("ProfitLossFromOperatingActivities", "7"),
        ).lines
        == {}
    )


def test_s407_ac6_a_segments_line_is_unclear_not_absent():
    read = read_report(
        report(
            *INCOME,
            TOP[1],
            flow("ProfitLossFromDiscontinuedOperations", "8", ctx="seg"),
        )
    )
    assert read.unclear(Y25) == {"ifrs-full:ProfitLossFromDiscontinuedOperations"}
    assert "discontinued_profit" not in read_statement(read, Y25).lines


PLANT = "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"
SOFT = "PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities"
COMBINED = "PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwillInvestmentPropertyAndOtherNoncurrentAssets"


def spent(*section: str) -> tuple[Decimal | None, str | None]:
    """Capital spending, with these lines in the investing section."""
    return one("capital_spending", FLOWS[0], *section, FLOWS[1], FLOWS[2])


def test_s407_ac6_capital_spending():
    assert spent(flow(COMBINED, "40"), flow(PLANT, "30"), flow(SOFT, "10")) == (
        40,
        "tag",
    )
    assert spent(flow(PLANT, "30"), flow(SOFT, "10", extra='sign="-"')) == (40, "sum")
    assert spent(flow(PLANT, "30")) == (30, "tag")
    assert spent(
        flow(PLANT, "30"), flow("PaymentsForDevelopmentProjectExpenditure", "300")
    ) == (330, "sum")
    on_top = [
        flow("PurchaseOfExplorationAndEvaluationAssets", "100"),
        flow("PurchaseOfBiologicalAssets", "9"),
    ]
    assert spent(flow(COMBINED, "40"), *on_top) == (149, "sum")
    assert spent(flow(SOFT, "10")) == (None, None)
    assert spent(flow(PLANT, "30"), flow(SOFT, "10"), flow(SOFT, "12")) == (None, None)
    assert spent(
        flow(PLANT, "30"),
        flow("CashFlowsUsedInExplorationAndDevelopmentActivities", "9"),
    ) == (None, None)
    assert one("capital_spending", flow(PLANT, "30")) == (
        None,
        None,
    )  # no cash flow statement


@pytest.mark.parametrize(
    "name",
    [
        "CapitalExpenditures", "CapitalisedDevelopmentCosts", "InvestmentInMultiClientLibrary", "InvestmentsInRigs",
        "PaymentsForNewbuildings", "InstalmentsOnShipsUnderConstruction", "PurchaseOfVesselsAndShares",
        "SalesAndPurchaseOfShips",
        "InvestmentsInSharedInfrastructure", "Investeringer",
    ],
)  # fmt: skip
def test_s407_ac6_an_own_line_that_may_be_spending_makes_it_unknown(name):
    assert spent(flow(PLANT, "30"), flow(f"pip:{name}", "300")) == (None, None)
    late = [
        FLOWS[0],
        flow(PLANT, "30"),
        *FLOWS[1:],
        flow(f"pip:{name}ClassifiedAsInvestingActivities", "300"),
    ]
    assert one("capital_spending", *late) == (None, None)


@pytest.mark.parametrize(
    "name",
    [
        "ProceedsFromSaleOfVessels",
        "PurchaseOfSharesInSubsidiaries",
        "LoansToAssociates",
        "InterestReceived",
    ],
)
def test_s407_ac6_other_own_investing_lines_leave_spending_alone(name):
    assert spent(flow(PLANT, "30"), flow(f"pip:{name}", "300")) == (30, "tag")


def test_s407_ac3_other_words_for_customers():
    assert st(*SHEET, bs("pip:DepositsFromClients", "700")).bank_or_insurer is None


def test_s407_ac6_an_own_spending_line_with_two_values_is_not_absent():
    name = "pip:InvestmentsInRigsClassifiedAsInvestingActivities"
    assert spent(flow(PLANT, "30"), flow(name, "300"), flow(name, "310")) == (
        None,
        None,
    )


def test_s407_ac6_decommissioning_is_no_spending():
    name = "pip:PaymentsForAbandonmentOfFieldsClassifiedAsInvestingActivities"
    assert spent(flow(PLANT, "30"), flow(name, "4")) == (30, "tag")


def test_s407_ac6_an_own_interest_payment_beside_the_ifrs_one():
    paid = flow("InterestPaidClassifiedAsOperatingActivities", "6")
    assert one("interest_paid", paid, flow("pip:InterestPaidOnLeases", "4")) == (
        None,
        None,
    )
    assert one("interest_paid", paid, flow("pip:InterestReceivedAndPaid", "0")) == (
        6,
        "tag",
    )


def test_s407_ac6_spending_first_printed_on_another_page_is_unknown():
    highlights = [FLOWS[0], FLOWS[1]]
    own = flow("pip:InvestmentsInNewbuildings", "70")
    body = [*highlights, flow(PLANT, "30"), own, FLOWS[2]]
    assert one("capital_spending", *body) == (None, None)


def test_s407_ac6_interest_paid_cannot_pass_for_an_unclear_expense():
    paid = flow("InterestPaidClassifiedAsOperatingActivities", "6")
    twice = [flow("InterestExpense", "40"), flow("InterestExpense", "10")]
    assert one("interest_paid", paid, *twice) == (None, None)
    assert one("interest_paid", paid, flow("InterestExpense", "10")) == (6, "tag")
