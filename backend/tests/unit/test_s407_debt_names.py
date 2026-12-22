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
