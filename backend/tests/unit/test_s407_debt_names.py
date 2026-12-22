"""S407-T2: a name that may hide a debt never counts as harmless (S407-AC7). Made-up PIP only (D-009)."""

from __future__ import annotations

import pytest

from tests.ix_statement import NONCURRENT, SHEET, TOP, bs, sheet, st, value

# Names the review of S407-T2 tried: each hides a debt behind an ordinary word.
HIDDEN = [
    "MortgagePayable", "AmountsPayableToBanks", "SellerCreditPayable", "PayableToParent", "LeaseAndBankLiabilities",
    "TaxEquityFinance", "PayableUnderSaleAndLeaseback", "DerivativesAndBankLiabilities", "SupplierFinancePayables",
    "ShareholderloanPayable", "SellersCredit", "LiabilitiesToBanks", "RevolvingFacility", "RepurchaseObligation",
    "LangsiktigGjeld", "AssetBackedBorrowings", "LoansFromAssetManagers", "AssetFinanceLoans", "LongtermObligations", "LeaseAndFinancialLiabilities", "BorrowingsLeasesAndDeposits",
    "DeferredPaymentObligations", "OtherFinancialLiabilitiesLongterm",
]  # fmt: skip


@pytest.mark.parametrize("name", HIDDEN)
def test_s407_ac7_a_name_that_may_hide_debt_unsettles_the_figure(name):
    line = bs(f"pip:{name}", "100")
    assert value(st(*sheet([line, *NONCURRENT[1:]])), "borrowings") is None
    beside = [line, bs("LongtermBorrowings", "50"), NONCURRENT[2]]
    assert value(st(*sheet(beside)), "borrowings") is None


@pytest.mark.parametrize(
    "name",
    [
        "RepurchaseAgreementsAndCashCollateralOnSecuritiesLent",
        "LiabilitiesDueToCentralBanks",
    ],
)
def test_s407_ac7_an_ifrs_line_nobody_placed_unsettles_the_figure(name):
    beside = [bs(name, "100"), bs("LongtermBorrowings", "50"), NONCURRENT[2]]
    assert value(st(*sheet(beside)), "borrowings") is None


@pytest.mark.parametrize(
    "name",
    [
        "pip:PensionLiabilities", "pip:PublicDutiesPayable", "pip:AccruedExpensesAndDeferredIncome", "pip:VATPayable",
        "pip:PrepaymentsFromCustomers", "pip:NonCurrentLeasingLiabilities", "NoncurrentDerivativeFinancialLiabilities",
        "OtherNoncurrentLiabilities", "LongtermProvisionForDecommissioningRestorationAndRehabilitationCosts",
    ],
)  # fmt: skip
def test_s407_ac7_ordinary_liabilities_hold_no_debt(name):
    assert value(st(*sheet([bs(name, "100"), *NONCURRENT[1:]])), "borrowings") == 0


def test_s407_ac7_an_asset_called_a_loan_is_not_debt():
    statement = st(
        *TOP,
        bs("pip:LoansToAssociates", "30"),
        bs("pip:InterestBearingReceivables", "9"),
        *SHEET[2:],
    )
    assert value(statement, "borrowings") == 0


def test_s407_ac7_a_name_with_both_a_loan_and_a_payable_is_in_doubt():
    line = bs("NotesPayable", "100")
    assert value(st(*sheet([NONCURRENT[1], line, NONCURRENT[2]])), "borrowings") is None


FINANCIAL = bs("OtherNoncurrentFinancialLiabilities", "100")


@pytest.mark.parametrize(
    "line",
    [
        pytest.param(bs("LongtermBorrowings", "0"), id="a debt paid off this year"),
        pytest.param(bs("LongtermBorrowings", "-", fmt="ixt:fixed-zero"), id="a dash"),
    ],
)
def test_s407_ac7_a_debt_of_nothing_vouches_for_no_other_line(line):
    body = sheet([line, FINANCIAL, *NONCURRENT[1:]])
    assert value(st(*body), "borrowings") is None


@pytest.mark.parametrize(
    "name",
    [
        "DerivativesAndOtherFinancialLiabilities",
        "FinancialLiabilitiesIncludingDerivatives",
    ],
)
def test_s407_ac7_derivatives_with_something_else_prove_nothing(name):
    assert (
        value(st(*sheet([bs(f"pip:{name}", "100"), *NONCURRENT[1:]])), "borrowings")
        is None
    )


@pytest.mark.parametrize(
    "name",
    [
        "NoncurrentInterestBearingLeaseLiabilities",
        "NoncurrentLeaseDebt",
        "NoncurrentNonInterestBearingLeaseLiabilities",
    ],
)
def test_s407_ac7_a_lease_alone_is_no_borrowing(name):
    lease = bs(f"pip:{name}", "50")
    assert value(st(*sheet([NONCURRENT[0], lease, NONCURRENT[2]])), "borrowings") == 0
    assert value(st(*sheet([FINANCIAL, lease, NONCURRENT[2]])), "borrowings") is None


@pytest.mark.parametrize(
    "name",
    [
        "NoncurrentRecognisedLiabilitiesDefinedBenefitPlan",
        "LongtermOnerousContractsProvision",
        "NetDeferredTaxLiabilities",
        "RentDeferredIncomeClassifiedAsNoncurrent",
    ],
)
def test_s407_ac7_ifrs_lines_that_hold_no_debt_by_definition(name):
    assert value(st(*sheet([bs(name, "100"), *NONCURRENT[1:]])), "borrowings") == 0


@pytest.mark.parametrize(
    "name", ["UndrawnCreditFacilityLoans", "NetInterestBearingDebt"]
)
def test_s407_ac7_key_figures_off_the_sheet_change_nothing(name):
    assert value(st(*SHEET, bs(f"pip:{name}", "70")), "borrowings") == 0


def test_s407_ac7_a_printed_total_of_liabilities_must_agree():
    assert value(st(*SHEET, bs("Liabilities", "400")), "borrowings") == 0
    assert value(st(*SHEET, bs("Liabilities", "500")), "borrowings") is None
    twice = [bs("Liabilities", "400"), bs("Liabilities", "500")]
    assert value(st(*SHEET, *twice), "borrowings") is None
