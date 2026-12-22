"""S407-T2: from tagged facts to statement lines. Made-up company PIP only (D-009)."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

import pytest

from app.facts.filings.extraction.ifrs_statement import Statement, read_statement
from app.facts.filings.extraction.ix_document import read_report
from tests.ix_report import num, report

M = 1_000_000
Y25, Y24 = date(2025, 12, 31), date(2024, 12, 31)


def bs(name: str, text: str, **more: str) -> str:
    return num(
        name if ":" in name else f"ifrs-full:{name}",
        text,
        ctx=more.pop("ctx", "e25"),
        **more,
    )


def flow(name: str, text: str, **more: str) -> str:
    return num(name if ":" in name else f"ifrs-full:{name}", text, **more)


def st(*body: str, year: date = Y25) -> Statement:
    return read_statement(read_report(report(*body)), year)


def value(statement: Statement, line: str) -> Decimal | None:
    found = statement.lines.get(line)
    return None if found is None else found.value


def how(statement: Statement, line: str) -> str:
    return statement.lines[line].how


TOP = [flow("ProfitLoss", "50"), bs("Assets", "1,000")]
EQUITY = [bs("EquityAttributableToOwnersOfParent", "600"), bs("Equity", "600")]
NONCURRENT = [
    bs("DeferredTaxLiabilities", "100"),
    bs("NoncurrentLeaseLiabilities", "50"),
    bs("NoncurrentLiabilities", "150"),
]
CURRENT = [
    bs("TradeAndOtherCurrentPayables", "200"),
    bs("CurrentTaxLiabilitiesCurrent", "50"),
    bs("CurrentLiabilities", "250"),
]
SHEET = [*TOP, *EQUITY, *NONCURRENT, *CURRENT]  # 600 + 150 + 250 = 1,000


def sheet(
    noncurrent: list[str] | None = None,
    current: list[str] | None = None,
    more: list[str] | None = None,
) -> list[str]:
    return [
        *TOP,
        *EQUITY,
        *(NONCURRENT if noncurrent is None else noncurrent),
        *(CURRENT if current is None else current),
        *(more or []),
    ]


# ---- S407-AC7: no borrowings ------------------------------------------------------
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
    def nearly(total: str) -> Statement:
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


def test_s407_ac7_an_asset_called_a_loan_is_not_debt():
    statement = st(
        *TOP,
        bs("pip:LoansToAssociates", "30"),
        bs("pip:InterestBearingReceivables", "9"),
        *SHEET[2:],
    )
    assert value(statement, "borrowings") == 0


# ---- borrowings that are printed --------------------------------------------------
LONG = [
    bs("LongtermBorrowings", "100"),
    bs("NoncurrentLeaseLiabilities", "50"),
    NONCURRENT[2],
]
SHORT = [
    bs("CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings", "30"),
    bs("TradeAndOtherCurrentPayables", "220"),
    CURRENT[2],
]


@pytest.mark.parametrize(
    ("body", "want", "source"),
    [
        pytest.param([*TOP, bs("Borrowings", "230")], 230, "tag", id="one total"),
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
            id="the total's tag used for the non-current line only",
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
            id="one line with leases, as printed",
        ),
        pytest.param(
            [*TOP, LONG[0], SHORT[0]],
            130,
            "sum",
            id="both side totals, no subtotals to check",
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
        pytest.param([*TOP, LONG[0]], id="one side only, nothing to prove the other"),
        pytest.param(
            sheet(LONG, [bs("OtherCurrentFinancialLiabilities", "250"), CURRENT[2]]),
            id="current side in doubt",
        ),
        pytest.param(
            sheet(LONG, SHORT, [bs("Borrowings", "190")]), id="total and parts disagree"
        ),
        pytest.param(
            sheet(LONG, SHORT, [bs("pip:GreenBond", "40")]),
            id="an own bond line next to them",
        ),
        pytest.param(
            [*TOP, bs("NoncurrentPortionOfNoncurrentBondsIssued", "60"), SHORT[0]],
            id="a part without a sum to check",
        ),
        pytest.param(
            [*TOP, bs("Borrowings", "100"), SHORT[0]], id="a total that may be one side"
        ),
    ],
)
def test_s407_ac7_half_a_debt_is_unknown(body):
    assert value(st(*body), "borrowings") is None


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


def test_s407_ac6_unclear_values_refused_two_currencies():
    usd = st(*TOP, bs("LongtermBorrowings", "100", unit="USD"), SHORT[0])
    assert value(usd, "borrowings") is None
    mixed = st(*TOP, flow("ProfitLossFromOperatingActivities", "70", unit="USD"))
    assert mixed.currency == "NOK"
    assert value(mixed, "operating_profit") is None


# ---- S407-AC3: bank or insurer ----------------------------------------------------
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


# ---- payments that are not printed ------------------------------------------------
FLOWS = [
    flow("CashFlowsFromUsedInOperatingActivities", "90"),
    flow("CashFlowsFromUsedInInvestingActivities", "40", extra='sign="-"'),
    flow("CashFlowsFromUsedInFinancingActivities", "30", extra='sign="-"'),
]
NO_LEASE = [bs("DeferredTaxLiabilities", "150"), NONCURRENT[2]]


def test_s407_ac7_no_payment_line_and_no_such_debt_is_none_paid():
    statement = st(*sheet(NO_LEASE), *FLOWS)
    for line in ("lease_payments", "decommissioning_payments"):
        assert value(statement, line) == 0
        assert how(statement, line) == "none printed"


@pytest.mark.parametrize(
    ("body", "line"),
    [
        pytest.param([*SHEET, *FLOWS], "lease_payments", id="a lease debt"),
        pytest.param(
            [*sheet(NO_LEASE, more=[bs("RightofuseAssets", "50")]), *FLOWS],
            "lease_payments",
            id="a leased asset",
        ),
        pytest.param(
            [*sheet(NO_LEASE), *FLOWS, flow("pip:LeaseInstalments", "5")],
            "lease_payments",
            id="an own line not understood",
        ),
        pytest.param(
            [*sheet(NO_LEASE), *FLOWS[:2]],
            "lease_payments",
            id="no full cash flow statement",
        ),
        pytest.param([*TOP, *FLOWS], "lease_payments", id="no balance sheet"),
        pytest.param(
            [
                *sheet(NO_LEASE),
                *FLOWS,
                flow("PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities", "5"),
                flow("PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities", "8"),
            ],
            "lease_payments",
            id="paid, with two values",
        ),
        pytest.param(
            [
                *sheet(
                    NO_LEASE,
                    more=[
                        bs(
                            "LongtermProvisionForDecommissioningRestorationAndRehabilitationCosts",
                            "80",
                        )
                    ],
                ),
                *FLOWS,
            ],
            "decommissioning_payments",
            id="a decommissioning debt",
        ),
    ],
)
def test_s407_ac7_a_debt_without_a_payment_line_is_unknown(body, line):
    assert line not in st(*body).lines


def test_s407_ac7_payments_that_are_printed():
    tagged = st(
        *SHEET,
        *FLOWS,
        flow("PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities", "12"),
    )
    assert value(tagged, "lease_payments") == 12 * M
    own = st(
        *SHEET,
        *FLOWS,
        flow(
            "pip:RepaymentsOfLeasePrincipalClassifiedAsFinancingActivities",
            "9",
            extra='sign="-"',
        ),
        flow("pip:InterestOnLeasesClassifiedAsFinancingActivities", "2"),
        flow("pip:PaymentsForAbandonmentClassifiedAsInvestingActivities", "4"),
    )
    assert (
        value(own, "lease_payments") == 9 * M
    )  # the interest is already in the profit
    assert value(own, "decommissioning_payments") == 4 * M


# ---- the income statement ---------------------------------------------------------
INCOME = [flow("ProfitLossBeforeTax", "60"), flow("ProfitLoss", "50")]


def test_s407_ac7_no_discontinued_line_is_none():
    statement = st(*INCOME, bs("Assets", "1,000"))
    assert value(statement, "discontinued_profit") == 0
    assert how(statement, "discontinued_profit") == "none printed"


@pytest.mark.parametrize(
    ("body", "want"),
    [
        pytest.param(
            [*INCOME, flow("ProfitLossFromDiscontinuedOperations", "8")],
            8 * M,
            id="printed",
        ),
        pytest.param(INCOME[1:], None, id="no tagged income statement"),
        pytest.param(
            [*INCOME, flow("ProfitLossFromContinuingOperations", "42")],
            None,
            id="continuing profit differs",
        ),
        pytest.param(
            [*INCOME, flow("pip:ResultDiscontinuedBusiness", "8")],
            None,
            id="an own line",
        ),
        pytest.param(
            [
                *INCOME,
                flow("ProfitLossFromDiscontinuedOperations", "8"),
                flow("ProfitLossFromDiscontinuedOperations", "9"),
            ],
            None,
            id="two values",
        ),
    ],
)
def test_s407_ac7_discontinued_profit(body, want):
    assert value(st(*body, bs("Assets", "1,000")), "discontinued_profit") == want


def _one(line: str, *body: str) -> tuple[Decimal | None, str | None]:
    statement = st(*body, bs("Assets", "1,000"))
    found = statement.lines.get(line)
    return (None, None) if found is None else (found.value / M, found.how)


def test_s407_ac2_wear_and_impairment():
    line = "depreciation_and_impairment"
    both = "DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss"
    loss = "ImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss"
    wear = "DepreciationAndAmortisationExpense"
    assert _one(line, flow(both, "30")) == (30, "tag")
    assert _one(line, flow(both, "30"), flow(wear, "25"), flow(loss, "5")) == (
        30,
        "tag",
    )
    assert _one(line, flow(wear, "25"), flow(loss, "5")) == (30, "sum")
    assert _one(line, flow(wear, "25"), flow(loss, "5", extra='sign="-"')) == (
        20,
        "sum",
    )
    assert _one(line, flow(wear, "25", extra='sign="-"')) == (25, "tag")
    assert _one(
        line, flow("DepreciationExpense", "20"), flow("AmortisationExpense", "3")
    ) == (23, "sum")
    assert _one(
        line, flow("AdjustmentsForDepreciationAndAmortisationExpense", "24")
    ) == (24, "stand-in")
    assert _one(line, flow("DepreciationExpense", "20")) == (20, "stand-in")
    assert _one(line, flow(wear, "25"), flow(loss, "5"), flow(loss, "6")) == (
        None,
        None,
    )
    assert _one(line, flow(both, "30", extra='sign="-"')) == (None, None)
    assert _one(line) == (None, None)


def test_s407_ac2_interest():
    assert _one(
        "interest_expense",
        flow("InterestExpense", "10"),
        flow("InterestExpenseOnBorrowings", "7"),
    ) == (10, "tag")
    assert _one("interest_expense", flow("InterestExpenseOnBorrowings", "7")) == (
        7,
        "stand-in",
    )
    assert _one("interest_expense", flow("InterestExpense", "0")) == (0, "tag")
    paid = [
        flow("InterestPaidClassifiedAsOperatingActivities", "6"),
        flow("InterestPaidClassifiedAsFinancingActivities", "3", extra='sign="-"'),
    ]
    assert _one("interest_paid", *paid) == (9, "sum")
    assert _one("interest_paid", paid[0]) == (6, "tag")


def test_s407_ac2_profit_and_equity_of_ordinary_holders():
    ordinary = "ProfitLossAttributableToOrdinaryEquityHoldersOfParentEntity"
    owners, others = (
        "ProfitLossAttributableToOwnersOfParent",
        "ProfitLossAttributableToNoncontrollingInterests",
    )
    line = "profit_to_ordinary"
    assert _one(
        line, flow(ordinary, "44"), flow(owners, "47"), flow("ProfitLoss", "50")
    ) == (44, "tag")
    assert _one(line, flow(owners, "47"), flow("ProfitLoss", "50")) == (47, "tag")
    assert _one(line, flow("ProfitLoss", "50"), flow(others, "3")) == (47, "sum")
    assert _one(line, flow("ProfitLoss", "50")) == (50, "tag")
    assert _one(
        line, flow("ProfitLoss", "50"), bs("NoncontrollingInterests", "20")
    ) == (None, None)
    assert _one(line, flow(owners, "47"), bs("OtherEquityInterest", "100")) == (
        None,
        None,
    )
    assert _one(line, flow(owners, "47"), flow("pip:DividendsToHybridOwners", "4")) == (
        None,
        None,
    )

    line = "ordinary_equity"
    mine = bs("EquityAttributableToOwnersOfParent", "580")
    assert _one(line, mine, bs("Equity", "600")) == (580, "tag")
    assert _one(line, mine, bs("OtherEquityInterest", "100")) == (None, None)
    assert _one(line, bs("Equity", "600"), bs("NoncontrollingInterests", "20")) == (
        580,
        "sum",
    )
    assert _one(line, bs("Equity", "600")) == (600, "tag")
    assert _one(line, mine, bs("pip:HybridCapital", "100")) == (None, None)
    assert _one(line, bs("Equity", "600"), flow(others, "3")) == (None, None)
    assert _one("total_equity", mine, bs("Equity", "600")) == (600, "tag")


def test_s407_ac2_capital_spending():
    line = "capital_spending"
    plant = "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"
    soft = "PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities"
    combined = "PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwillInvestmentPropertyAndOtherNoncurrentAssets"
    assert _one(line, flow(combined, "40"), flow(plant, "30"), flow(soft, "10")) == (
        40,
        "tag",
    )
    assert _one(line, flow(plant, "30"), flow(soft, "10", extra='sign="-"')) == (
        40,
        "sum",
    )
    assert _one(line, flow(plant, "30")) == (30, "tag")
    assert _one(line, flow(soft, "10")) == (None, None)
    assert _one(line, flow(plant, "30"), flow(soft, "10"), flow(soft, "12")) == (
        None,
        None,
    )
    assert _one(
        line, flow(plant, "30"), flow("pip:PurchaseOfVesselsAndDevelopment", "90")
    ) == (None, None)


def test_s407_ac2_shares_and_earnings_per_share():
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


def test_s407_ac2_plain_lines_and_their_rounding():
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


def test_s407_ac5_another_years_line_is_never_borrowed():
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


# ---- one test for every refusal ---------------------------------------------------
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
    assert value(st(*SHEET, zero), "borrowings") == 0
    assert value(st(*TOP, zero), "borrowings") is None  # nothing on the sheet proves it


def test_s407_ac7_a_name_with_both_a_loan_and_a_payable_is_in_doubt():
    line = bs("NotesPayable", "100")
    assert value(st(*sheet([NONCURRENT[1], line, NONCURRENT[2]])), "borrowings") is None


@pytest.mark.parametrize(
    "extra",
    [
        pytest.param(
            [LONG[0], SHORT[0], bs("BondsIssued", "9")], id="totals and a loose bond"
        ),
        pytest.param(
            [LONG[0], SHORT[0], bs("Borrowings", "190")], id="totals that disagree"
        ),
        pytest.param([bs("Borrowings", "1,001")], id="more debt than assets"),
    ],
)
def test_s407_ac7_without_sums_only_whole_totals_count(extra):
    assert value(st(*TOP, *extra), "borrowings") is None


def test_s407_ac7_debt_above_assets_needs_equity_below_zero():
    under = bs("Equity", "200", extra='sign="-"')
    assert value(st(*TOP, under, bs("Borrowings", "1,001")), "borrowings") == 1_001 * M
    assert (
        value(st(*TOP, bs("Equity", "200"), bs("Borrowings", "1,001")), "borrowings")
        is None
    )


@pytest.mark.parametrize(
    "balance",
    [
        pytest.param([TOP[0], TOP[1], *NO_LEASE, *CURRENT], id="no equity"),
        pytest.param([*TOP, *EQUITY, *NO_LEASE], id="no current liabilities, no total"),
    ],
)
def test_s407_ac7_none_paid_needs_a_whole_balance_sheet(balance):
    assert "lease_payments" not in st(*balance, *FLOWS).lines


def test_s407_ac7_a_printed_zero_lease_debt_is_no_debt():
    body = [*sheet(NO_LEASE, more=[bs("LeaseLiabilities", "0")]), *FLOWS]
    assert value(st(*body), "lease_payments") == 0


def test_s407_ac7_unclear_own_payment_lines_are_not_absent():
    name = "pip:RepaymentsOfLeasePrincipalClassifiedAsFinancingActivities"
    tag = "PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities"
    base = [*sheet(NO_LEASE), *FLOWS]
    assert "lease_payments" not in st(*base, flow(name, "5"), flow(name, "6")).lines
    assert (
        "lease_payments"
        not in st(*base, flow(tag, "5"), flow(name, "5"), flow(name, "6")).lines
    )
    assert "lease_payments" not in st(*base, flow(name, "5", unit="USD")).lines
    assert "lease_payments" not in st(*base, flow(tag, "5"), flow(name, "6")).lines
    assert (
        "lease_payments"
        not in st(*base, flow("pip:LeaseThing", "5"), flow("pip:LeaseThing", "6")).lines
    )


def test_s407_ac7_continuing_profit_with_two_values_unsettles_none_discontinued():
    going = [flow("ProfitLossFromContinuingOperations", x) for x in ("50", "42")]
    assert "discontinued_profit" not in st(*INCOME, TOP[1], *going).lines


def test_s407_ac7_a_sum_is_as_precise_as_its_coarsest_part():
    statement = st(
        *TOP,
        LONG[0],
        bs(
            "CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings",
            "30",
            decimals="-3",
        ),
    )
    assert statement.lines["borrowings"].decimals == -6


def test_s407_ac3_unclear_hints():
    twice = [bs("InsuranceContractsThatAreLiabilities", x) for x in ("5", "6")]
    assert st(*SHEET, *twice).bank_or_insurer is None


def test_s407_ac2_a_printed_zero_hybrid_changes_nothing():
    body = [
        flow("ProfitLossAttributableToOwnersOfParent", "47"),
        bs("OtherEquityInterest", "0"),
    ]
    assert _one("profit_to_ordinary", *body) == (47, "tag")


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


def test_s407_ac6_a_tag_without_a_readable_period_is_unclear_for_every_year():
    lost = bs("Borrowings", "60", ctx="nowhere")
    assert value(st(*SHEET, lost), "borrowings") is None
    read = read_report(report(*SHEET, lost))
    assert read.unclear(Y25) == {"ifrs-full:Borrowings"}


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


def test_s407_ac7_a_gap_in_the_inner_subtotal_counts():
    current = [
        bs("TradeAndOtherCurrentPayables", "120"),
        bs(BEFORE, "240"),
        bs("ShorttermBorrowings", "10"),
        bs("CurrentLiabilities", "250"),
    ]
    assert value(st(*sheet(current=current)), "borrowings") is None
