"""Which report tags give which statement line, version 1.

Provenance (constitution rules 3 and 9): `specs/407-yearly-reports/plan.md`, decisions 5 to 7 and 9. The
choice of tags follows Aladdin's `reuse-parts/backend/app/facts/filings/extraction/ixbrl.py`. Every name
was checked against the IFRS Accounting Taxonomy schemas of 2019 to 2025 (`xbrl.ifrs.org`), sign and period
type too. Three of Aladdin's names are in none of them and are left out: `InterestPaid`,
`NoncurrentPortionOfNoncurrentBorrowings` and `GainLossArisingFromChangesInFairValueLessCostsToSell...`.

IFRS names only, without the "ifrs-full:" in front. A company's own tags are read by name in three places:
`LEASE_PAYMENT_OWN`, `DECOMMISSIONING_PAYMENT_OWN` and `DEBT_WITH_LEASES_OWN`. Everywhere else an own tag
can only make a line unknown. Once frozen, a change is `ifrs_lines_v2.py`, never an edit here: refused
files are read again only when this version changes (plan, decision 12).
"""

from __future__ import annotations

import re

IFRS_LINES_VERSION = "ifrs_lines_v1"

# ---- the balance sheet ------------------------------------------------------------
ASSETS = "Assets"
EQUITY = "Equity"
EQUITY_OF_OWNERS = "EquityAttributableToOwnersOfParent"
EQUITY_OF_OTHERS = "NoncontrollingInterests"
OTHER_EQUITY = (
    "OtherEquityInterest"  # hybrid capital: equity, but not the ordinary holders'
)
CASH = "CashAndCashEquivalents"

LIABILITIES = "Liabilities"
NONCURRENT = "NoncurrentLiabilities"
CURRENT = "CurrentLiabilities"
CURRENT_BEFORE_HELD_FOR_SALE = "CurrentLiabilitiesOtherThanLiabilitiesIncludedInDisposalGroupsClassifiedAsHeldForSale"
# Walking up from a liabilities subtotal, its lines end at the first of these.
SECTION_EDGES = frozenset(
    {
        ASSETS,
        EQUITY,
        EQUITY_OF_OWNERS,
        EQUITY_OF_OTHERS,
        "EquityAndLiabilities",
        LIABILITIES,
        NONCURRENT,
        CURRENT,
    }
)

# ---- borrowings -------------------------------------------------------------------
BORROWINGS_TOTAL = "Borrowings"
BORROWINGS_NONCURRENT = (
    "LongtermBorrowings"  # "non-current portion of non-current borrowings"
)
BORROWINGS_CURRENT = "CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings"
BORROWING_PARTS_NONCURRENT = frozenset(
    {
        "NoncurrentPortionOfNoncurrentLoansReceived",
        "NoncurrentPortionOfNoncurrentSecuredBankLoansReceived",
        "NoncurrentPortionOfNoncurrentUnsecuredBankLoansReceived",
        "NoncurrentPortionOfNoncurrentBondsIssued",
        "NoncurrentPortionOfNoncurrentNotesAndDebenturesIssued",
        "NoncurrentPortionOfNoncurrentCommercialPapersIssued",
        "NoncurrentPortionOfOtherNoncurrentBorrowings",
        "NoncurrentDebtInstrumentsIssued",
    }
)
BORROWING_PARTS_CURRENT = frozenset(
    {
        "ShorttermBorrowings",
        "CurrentPortionOfLongtermBorrowings",
        "CurrentLoansReceivedAndCurrentPortionOfNoncurrentLoansReceived",
        "CurrentSecuredBankLoansReceivedAndCurrentPortionOfNoncurrentSecuredBankLoansReceived",
        "CurrentUnsecuredBankLoansReceivedAndCurrentPortionOfNoncurrentUnsecuredBankLoansReceived",
        "CurrentBondsIssuedAndCurrentPortionOfNoncurrentBondsIssued",
        "CurrentNotesAndDebenturesIssuedAndCurrentPortionOfNoncurrentNotesAndDebenturesIssued",
        "CurrentCommercialPapersIssuedAndCurrentPortionOfNoncurrentCommercialPapersIssued",
        "OtherCurrentBorrowingsAndCurrentPortionOfOtherNoncurrentBorrowings",
        "CurrentDebtInstrumentsIssued",
    }
)
BORROWING_PARTS_EITHER = frozenset(
    {
        "LoansReceived",
        "SecuredBankLoansReceived",
        "UnsecuredBankLoansReceived",
        "BondsIssued",
        "NotesAndDebenturesIssued",
        "CommercialPapersIssued",
        "OtherBorrowings",
        "DebtSecurities",
        "SubordinatedLiabilities",
    }
)
BORROWING_LINES = (
    frozenset({BORROWINGS_TOTAL, BORROWINGS_NONCURRENT, BORROWINGS_CURRENT})
    | BORROWING_PARTS_NONCURRENT
    | BORROWING_PARTS_CURRENT
    | BORROWING_PARTS_EITHER
)

# A company's own line for borrowings and leases together: used as printed (plan, decision 7).
DEBT_WITH_LEASES_OWN = re.compile(
    r"(Borrowings?\w*And\w*Lease|Lease\w*And\w*Borrowings?|DebtAndLease|InterestBearingDebtInclLease)"
)
# A balance-sheet line whose name sounds like debt but is no line above: debt is then unknown.
SOUNDS_LIKE_DEBT = re.compile(
    r"(Borrow|Bonds?(?![a-z])|Loan|Debt|Debenture|CommercialPaper|Notes(?![a-z])|InterestBearing|Overdraft"
    r"|CreditFacilit|CreditInstitution|Convertible|Subordinated|Financing)"
)
# ...unless it is an asset.
NOT_OWED = re.compile(
    r"(Asset|Receivable|LoansAndAdvances|LoansTo|Held(?!ForSale)|Prepa|Allowance)"
)
# Liability lines that hold no borrowings. Any other name leaves room for doubt, so zero is not proven.
HOLDS_NO_DEBT = re.compile(
    r"^(?!\w*((?<!Derivative)Financial|HeldForSale))\w*"
    r"(Tax|Payable|Provision|Pension|Employee|Retirement|Lease|Derivative|Dividend|Accru|Accrual"
    r"|ContractLiabilit|Prepa|DeferredIncome|DeferredRevenue|GovernmentGrant|PublicDut|VAT)"
    r"|^Other(Current|Noncurrent)?(Nonfinancial)?Liabilities$"
)

# ---- the income statement ---------------------------------------------------------
OPERATING_PROFIT = "ProfitLossFromOperatingActivities"
PROFIT = "ProfitLoss"
PROFIT_BEFORE_TAX = "ProfitLossBeforeTax"
PROFIT_CONTINUING = "ProfitLossFromContinuingOperations"
PROFIT_DISCONTINUED = "ProfitLossFromDiscontinuedOperations"
PROFIT_TO_ORDINARY = "ProfitLossAttributableToOrdinaryEquityHoldersOfParentEntity"
PROFIT_TO_OWNERS = "ProfitLossAttributableToOwnersOfParent"
PROFIT_TO_OTHERS = "ProfitLossAttributableToNoncontrollingInterests"

WEAR_WITH_IMPAIRMENT = "DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss"
WEAR = "DepreciationAndAmortisationExpense"
WEAR_PARTS = ("DepreciationExpense", "AmortisationExpense")
IMPAIRMENT = "ImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss"
# The cash flow statement's add-backs stand in when the income statement prints none.
WEAR_WITH_IMPAIRMENT_ADDED_BACK = (
    "AdjustmentsForDepreciationAndAmortisationExpenseAnd"
    "ImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss"
)
WEAR_ADDED_BACK = "AdjustmentsForDepreciationAndAmortisationExpense"
LIVING_STOCK_GAINS = "GainsLossesOnFairValueAdjustmentBiologicalAssets"

INTEREST_EXPENSE = "InterestExpense"
INTEREST_ON_BORROWINGS = "InterestExpenseOnBorrowings"
INTEREST_PAID = (
    "InterestPaidClassifiedAsOperatingActivities",
    "InterestPaidClassifiedAsInvestingActivities",
    "InterestPaidClassifiedAsFinancingActivities",
)
# The second name was in the taxonomies of 2019 and 2020 only.
BASIC_EPS = ("BasicEarningsLossPerShare", "BasicAndDilutedEarningsLossPerShare")

# ---- the cash flow statement ------------------------------------------------------
CASH_FLOW_TOTALS = (
    "CashFlowsFromUsedInOperatingActivities",
    "CashFlowsFromUsedInInvestingActivities",
    "CashFlowsFromUsedInFinancingActivities",
)
SPENDING_COMBINED = (
    "PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwill"
    "InvestmentPropertyAndOtherNoncurrentAssets"
)
# One of the first group must be there; the second group is added when printed.
SPENDING_MAIN = (
    "PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities",
    "PurchaseOfOilAndGasAssets",
    "PurchaseOfMiningAssets",
)
SPENDING_MORE = (
    "PurchaseOfExplorationAndEvaluationAssets",
    "PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities",
    "PurchaseOfBiologicalAssets",
    "PurchaseOfInvestmentProperty",
    "PurchaseOfOtherLongtermAssetsClassifiedAsInvestingActivities",
)
# A company's own line for buying the same things: spending is then unknown, not too low.
SPENDING_OWN = re.compile(
    r"(Purchase|Acqui|Invest|Payment|Expenditure|Addition)\w*"
    r"(PropertyPlant|Intangible|Exploration|OilAndGas|FixedAsset|TangibleAsset|Vessel|Licen[cs]e"
    r"|NoncurrentAsset|CapitalExpenditure|Development)"
)

LEASE_PAYMENTS = "PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities"
LEASE_PAYMENT_OWN = re.compile(
    r"^(?!\w*(Interest|Proceeds|Redemption|Issue|Borrowing|Bond))"
    r"(Payments?|Repayments?|Principal)\w*Lease\w*ClassifiedAsFinancingActivities$"
)
DECOMMISSIONING_PAYMENT_OWN = re.compile(
    r"^(?!\w*(Proceeds|Repayment|Redemption|Issue))"
    r"\w*(Decommissioning|Abandonment)\w*ClassifiedAs(Investing|Financing)Activities$"
)
# Any tag that sounds like the thing at all. One of these means "not printed" does not mean "none".
SOUNDS_LIKE_LEASE = re.compile(r"(Lease|Rightofuse|RightOfUse)")
SOUNDS_LIKE_DECOMMISSIONING = re.compile(
    r"(Decommission|Abandon|AssetRetirement|Dismantl|Removal|Restoration|Rehabilitat)"
)
SOUNDS_LIKE_DISCONTINUED = re.compile(r"Discontinu")
SOUNDS_LIKE_HYBRID = re.compile(
    r"(Hybrid|Perpetual|AdditionalTier|Tier1)", re.IGNORECASE
)

# ---- shares ------------------------------------------------------------------------
SHARES_OUTSTANDING = "NumberOfSharesOutstanding"
# These count the shares the company holds itself too, so worth per share comes out lower, never higher.
SHARES_ISSUED = ("NumberOfSharesIssuedAndFullyPaid", "NumberOfSharesIssued")

# ---- bank or insurer ---------------------------------------------------------------
CUSTOMER_DEPOSITS = frozenset(
    {
        "DepositsFromCustomers",
        "DepositsFromCustomersAtAmortisedCost",
        "NoncurrentDepositsFromCustomers",
        "CurrentDepositsFromCustomers",
    }
)
CUSTOMER_LOANS = frozenset(
    {"LoansAndAdvancesToCustomers", "LoansAndAdvancesToCustomersAtAmortisedCost"}
)
INSURANCE_LIABILITIES = frozenset(
    {
        "InsuranceContractsThatAreLiabilities",
        "InsuranceContractsIssuedThatAreLiabilities",
        "LiabilitiesArisingFromInsuranceContracts",  # until the taxonomy of 2022
    }
)
# Own tags that sound like either: the class is then unclear, not "neither".
SOUNDS_LIKE_BANK_OR_INSURER = re.compile(
    r"(Deposits?\w*Customer|Customer\w*Deposit|Loans?\w*Customer|InsuranceContract|InsuranceLiabilit"
    r"|TechnicalProvision|InsuranceProvision)"
)
