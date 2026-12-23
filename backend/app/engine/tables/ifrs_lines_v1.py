"""Which report tags give which statement line, version 1.

Provenance (constitution rules 3 and 9): `specs/407-yearly-reports/plan.md`, decisions 5 to 7 and 9. The
choice of tags follows Aladdin's `reuse-parts/backend/app/facts/filings/extraction/ixbrl.py`. Every name
was checked against the IFRS Accounting Taxonomy schemas of 2019 to 2025 (`xbrl.ifrs.org`), sign and period
type too. Three of Aladdin's names are in none of them and are left out: `InterestPaid`,
`NoncurrentPortionOfNoncurrentBorrowings` and `GainLossArisingFromChangesInFairValueLessCostsToSell...`.

IFRS names only, without the "ifrs-full:" in front. A company's own tag gives a figure in three places
only: one line for borrowings and leases together, lease payments and decommissioning payments. Its name can
also place it as a liability that is no debt, but only when every word in the name is on the lists below.
Any other own tag can only make a line unknown. Once frozen, a change is `ifrs_lines_v2.py`, never an edit
here: refused files are read again only when this version changes (plan, decision 12).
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
BORROWING_LINES = frozenset(
    {
        BORROWINGS_TOTAL,
        "LongtermBorrowings",
        "NoncurrentPortionOfNoncurrentLoansReceived",
        "NoncurrentPortionOfNoncurrentSecuredBankLoansReceived",
        "NoncurrentPortionOfNoncurrentUnsecuredBankLoansReceived",
        "NoncurrentPortionOfNoncurrentBondsIssued",
        "NoncurrentPortionOfNoncurrentNotesAndDebenturesIssued",
        "NoncurrentPortionOfNoncurrentCommercialPapersIssued",
        "NoncurrentPortionOfOtherNoncurrentBorrowings",
        "NoncurrentDebtInstrumentsIssued",
        "CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings",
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
        "LoansReceived",
        "SecuredBankLoansReceived",
        "UnsecuredBankLoansReceived",
        "BondsIssued",
        "NotesAndDebenturesIssued",
        "CommercialPapersIssued",
        "OtherBorrowings",
        "DebtSecurities",  # "debt instruments issued"
        "DebtInstrumentsIssuedAtAmortisedCost",
        "SubordinatedLiabilities",
        "SubordinatedLiabilitiesAtAmortisedCost",
        "DatedSubordinatedLiabilities",
        "UndatedSubordinatedLiabilities",
        "BankOverdraftsClassifiedAsCashEquivalents",
    }
)

# A liability holds no debt when every word of its name is in one of these two sets, and one at least is in
# the first. A list of words that mean debt can never be complete; this one fails towards unknown.
WORDS_THAT_SETTLE = frozenset(
    [
        "trade",
        "supplier",
        "suppliers",
        "tax",
        "taxes",
        "vat",
        "duties",
        "employee",
        "employees",
        "pension",
        "pensions",
        "retirement",
        "salary",
        "salaries",
        "wages",
        "holiday",
        "bonus",
        "provision",
        "provisions",
        "warranty",
        "restructuring",
        "lease",
        "leases",
        "leasing",
        "derivative",
        "derivatives",
        "dividend",
        "dividends",
        "accrued",
        "accrual",
        "accruals",
        "income",
        "revenue",
        "refund",
        "refunds",
        "grant",
        "grants",
        "contract",
        "prepayment",
        "prepayments",
        "decommissioning",
    ]
)
WORDS_THAT_ADD_NOTHING = frozenset(
    [
        "a",
        "and",
        "or",
        "other",
        "to",
        "of",
        "on",
        "for",
        "the",
        "from",
        "than",
        "including",
        "incl",
        "excluding",
        "total",
        "liabilities",
        "liability",
        "payable",
        "payables",
        "obligation",
        "obligations",
        "current",
        "non",
        "noncurrent",
        "long",
        "short",
        "term",
        "longterm",
        "shortterm",
        "nonfinancial",
        "classified",
        "as",
        "deferred",
        "value",
        "added",
        "excise",
        "social",
        "security",
        "public",
        "government",
        "benefit",
        "benefits",
        "defined",
        "post",
        "pay",
        "vacation",
        "expenses",
        "costs",
        "legal",
        "proceedings",
        "onerous",
        "miscellaneous",
        "restoration",
        "rehabilitation",
        "removal",
        "customer",
        "customers",
        "authorities",
        "portion",
    ]
)
DERIVATIVE_WORDS = frozenset({"derivative", "derivatives"})  # may be "financial"
# General IFRS lines that settle nothing by name, but are by definition not financial.
HOLDS_NO_DEBT = frozenset(
    {
        "OtherLiabilities",
        "OtherNoncurrentLiabilities",
        "OtherCurrentLiabilities",
        "OtherNonfinancialLiabilities",
        "OtherNoncurrentNonfinancialLiabilities",
        "OtherCurrentNonfinancialLiabilities",
        "OnerousContractsProvision",
        "LongtermOnerousContractsProvision",
        "ShorttermOnerousContractsProvision",
        "RecognisedLiabilitiesDefinedBenefitPlan",
        "NoncurrentRecognisedLiabilitiesDefinedBenefitPlan",
        "CurrentRecognisedLiabilitiesDefinedBenefitPlan",
        "NetDeferredTaxLiabilities",
        "RentDeferredIncome",
        "RentDeferredIncomeClassifiedAsCurrent",
        "RentDeferredIncomeClassifiedAsNoncurrent",
    }
)
# These may hold loans, so they never prove zero. Beside a printed borrowings line they are something else.
FINE_BESIDE_DEBT = frozenset(
    {
        "OtherFinancialLiabilities",
        "OtherNoncurrentFinancialLiabilities",
        "OtherCurrentFinancialLiabilities",
        "OtherPayables",
        "OtherNoncurrentPayables",
        "OtherCurrentPayables",
        "NoncurrentPayables",
        "NoncurrentInterestPayable",
        "CurrentInterestPayable",
        "LiabilitiesIncludedInDisposalGroupsClassifiedAsHeldForSale",
    }
)
# A company's own line for borrowings and leases together (plan, decision 7): a word of each, no others.
DEBT_WORDS = frozenset(
    {"borrowing", "borrowings", "loan", "loans", "bond", "bonds", "debt"}
)
# Words that put two things into one name. Without one, "lease debt" is only a lease.
JOINING_WORDS = frozenset({"and", "or", "other", "including", "incl", "excluding"})
LEASE_WORDS = frozenset({"lease", "leases", "leasing"})
INTEREST_WORDS = frozenset({"interest", "bearing"})
WORDS_BESIDE_DEBT = WORDS_THAT_ADD_NOTHING | INTEREST_WORDS

# An own line off the liabilities side that sounds like debt unsettles the figure...
SOUNDS_LIKE_DEBT = re.compile(
    r"borrow|bond|loan|debt|debenture|mortgage|creditfacilit|interestbearing|overdraft|commercialpaper"
    r"|notes|convertible|subordinat",
    re.IGNORECASE,
)
# ...unless it is money owed to the company, not borrowed yet, or a net figure of the company's own making.
OWED_TO_US = re.compile(
    r"(assets?|receivables?|held|granted)$|^(prepa|undrawn|net)|^(other|current|noncurrent|longterm|shortterm)*loans?"
    r"(andadvances|andreceivables)?to",
    re.IGNORECASE,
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
    "PurchaseOfBiologicalAssets",
    "PurchaseOfIntangibleAssetsClassifiedAsInvestingActivities",
    "PaymentsForDevelopmentProjectExpenditure",
    "PurchaseOfInvestmentProperty",
    "PurchaseOfOtherLongtermAssetsClassifiedAsInvestingActivities",
)
# The combined line names none of these, so they come on top of it.
SPENDING_ON_TOP = SPENDING_MORE[:2]
# Net or mixed flows: spending cannot be read out of them.
SPENDING_UNCLEAR = (
    "CashFlowsFromUsedInExplorationForAndEvaluationOfMineralResourcesClassifiedAsInvestingActivities",
    "CashFlowsUsedInExplorationAndDevelopmentActivities",
)
# An own investing line is no spending when it is money in, or names a financial thing and no asset bought.
MONEY_IN = re.compile(
    r"^(?!.*(Purchase|Acqui|Investments))(Net)?(Proceeds|Sales?|Disposals?|Receipts?|CashReceipts?)(?=[A-Z])"
)
FINANCIAL_THING = re.compile(
    r"Dividend|Interest|Loan|Share(?!d)|Subsidiar|Associate|JointVenture|Business|Deposit|Grant|Financial"
    r"|Securit|Bond|Fund|Derivative|Currency|Tax"
)
BOUGHT_THING = re.compile(
    r"Propert|Plant|Equipment|Intangible|Explor|Development|Asset|Vessel|Ship|Rig|Newbuild|Building|Land"
    r"|Licen[cs]e|Software|Capital|Capex|Library|Field|Mine|Construction|Machine|Infrastructure"
)
OWN_INVESTING = re.compile(r"ClassifiedAsInvestingActivities$|CapitalExpenditure|Capex")

LEASE_PAYMENTS = "PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities"
LEASE_PAYMENT_OWN = re.compile(
    r"^(?=.*Leas(e|ing))(?!.*(Interest|Proceeds|Redemption|Issue|Borrowing|Bond|Received))"
    r"(Payment|Repayment|Principal|Instalment|Installment).*ClassifiedAsFinancingActivities$"
)
DECOMMISSIONING_PAYMENT_OWN = re.compile(
    r"^(?=.*(Decommissioning|Abandonment))(?!.*(Proceeds|Repayment|Redemption|Issue|Received))"
    r".*ClassifiedAs(Investing|Financing)Activities$"
)
# Any tag that sounds like the thing at all. One of these means "not printed" does not mean "none".
SOUNDS_LIKE_LEASE = re.compile(r"Leas|(?<![Rr]e)leas|[Rr]ight[Oo]f[Uu]se|IFRS16")
SOUNDS_LIKE_DECOMMISSIONING = re.compile(
    r"Decommission|Abandon|Retirement(?!Benefit)|Dismantl|Removal|Restoration|Rehabilitat|Plugg|ARO|PAndA"
)
SOUNDS_LIKE_DISCONTINUED = re.compile(r"Discontinu|HeldForSale")
SOUNDS_LIKE_LIVING_STOCK = re.compile(
    r"Biolog|Biomass|Living|Livestock|Harvest|Fish|Salmon|Smolt|FairValueAdj"
)
# An own gain on living stock beside the IFRS line: which one counts is unclear. Cash flow add-backs aside.
OWN_LIVING_STOCK_GAIN = re.compile(
    r"^(?!Adjustment)(?=.*FairValue)(?=.*(Biolog|Biomass|Living|Livestock|Fish|Salmon|Smolt))"
)
OWN_INTEREST_PAID = re.compile(
    r"^(?=.*Interest)(?=.*([Pp]ay|Paid))(?!.*(Receiv|Payables?$))"
)
SOUNDS_LIKE_HYBRID = re.compile(r"Hybrid|Perpetual|AdditionalTier|Tier1", re.IGNORECASE)
# An own cash line about leases or decommissioning that is not matched above is a payment nobody can place.
SOUNDS_LIKE_A_PAYMENT = re.compile(
    r"[Pp]ay|Paid|Settle|Principal|Instal|Cash|Outflow|Expenditure|Activities$"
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
    r"^(?=.*(Deposit|Loan))(?=.*(Customer|Client|Public))|Insurance(Contract|Liabilit|Provision)"
    r"|TechnicalProvision"
)
