"""S407-T2: when a line nobody printed is a proven zero, and when it is unknown. Made-up PIP (D-009)."""

from __future__ import annotations

import pytest

from tests.ix_statement import (
    CURRENT,
    EQUITY,
    FLOWS,
    INCOME,
    NO_LEASE,
    NONCURRENT,
    SHEET,
    TOP,
    M,
    bs,
    flow,
    how,
    sheet,
    st,
    value,
)


def test_s407_ac6_no_payment_line_and_no_such_debt_is_none_paid():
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
def test_s407_ac6_a_debt_without_a_payment_line_is_unknown(body, line):
    assert line not in st(*body).lines


def test_s407_ac6_payments_that_are_printed():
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


def test_s407_ac6_no_discontinued_line_is_none():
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
def test_s407_ac6_discontinued_profit(body, want):
    assert value(st(*body, bs("Assets", "1,000")), "discontinued_profit") == want


@pytest.mark.parametrize(
    "balance",
    [
        pytest.param([TOP[0], TOP[1], *NO_LEASE, *CURRENT], id="no equity"),
        pytest.param([*TOP, *EQUITY, *NO_LEASE], id="no current liabilities, no total"),
    ],
)
def test_s407_ac6_none_paid_needs_a_whole_balance_sheet(balance):
    assert "lease_payments" not in st(*balance, *FLOWS).lines


def test_s407_ac6_a_printed_zero_lease_debt_is_no_debt():
    body = [*sheet(NO_LEASE, more=[bs("LeaseLiabilities", "0")]), *FLOWS]
    assert value(st(*body), "lease_payments") == 0


def test_s407_ac6_unclear_own_payment_lines_are_not_absent():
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


def test_s407_ac6_continuing_profit_with_two_values_unsettles_none_discontinued():
    going = [flow("ProfitLossFromContinuingOperations", x) for x in ("50", "42")]
    assert "discontinued_profit" not in st(*INCOME, TOP[1], *going).lines


def test_s407_ac6_leasing_is_a_lease_too():
    owed = [bs("pip:LeasingLiabilities", "150"), NONCURRENT[2]]
    paid = flow("pip:RepaymentOfLeasingClassifiedAsFinancingActivities", "12")
    assert "lease_payments" not in st(*sheet(owed), *FLOWS).lines
    assert value(st(*sheet(owed), *FLOWS, paid), "lease_payments") == 12 * M


def test_s407_ac6_a_second_lease_payment_nobody_can_place():
    tagged = flow("PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities", "2")
    other = flow("pip:CashOutflowVesselLeases", "90")
    assert "lease_payments" not in st(*SHEET, *FLOWS, tagged, other).lines


@pytest.mark.parametrize(
    "name", ["ProvisionForWellPlugging", "ProvisionARO", "Fjerningsforpliktelse"]
)
def test_s407_ac6_odd_names_for_decommissioning_are_unknown(name):
    owed = [bs(f"pip:{name}", "150"), NONCURRENT[2]]
    assert "decommissioning_payments" not in st(*sheet(owed), *FLOWS).lines


def test_s407_ac6_none_paid_needs_a_sheet_that_adds_up():
    gap = [bs("DeferredTaxLiabilities", "90"), NONCURRENT[2]]
    assert "lease_payments" not in st(*sheet(gap), *FLOWS).lines


def test_s407_ac6_continuing_profit_in_another_currency():
    going = flow("ProfitLossFromContinuingOperations", "42", unit="USD")
    assert "discontinued_profit" not in st(*INCOME, TOP[1], going).lines


def test_s407_ac6_no_living_stock_is_no_gain():
    line = "living_stock_gains"
    assert value(st(*INCOME, TOP[1]), line) == 0
    assert how(st(*INCOME, TOP[1]), line) == "none printed"
    assert line not in st(*INCOME, TOP[1], bs("BiologicalAssets", "200")).lines
    assert (
        line
        not in st(*INCOME, TOP[1], flow("pip:FairValueAdjustmentBiomass", "8")).lines
    )
    assert line not in st(TOP[0], TOP[1]).lines


@pytest.mark.parametrize(
    "name",
    [
        "RepaymentOfLeaseDebt",
        "LeaseRepayments",
        "PrincipalElementOfLeases",
        "SettlementOfLeaseLiabilities",
        "PaymentsOfLeasePrincipalAndInterest",
    ],
)
def test_s407_ac6_a_tagged_lease_payment_beside_an_own_one(name):
    tagged = flow("PaymentsOfLeaseLiabilitiesClassifiedAsFinancingActivities", "10")
    assert (
        "lease_payments"
        not in st(*SHEET, *FLOWS, tagged, flow(f"pip:{name}", "40")).lines
    )
    interest = flow("pip:InterestPaidOnLeases", "4")
    assert value(st(*SHEET, *FLOWS, tagged, interest), "lease_payments") == 10 * M
    owed = bs("pip:LeasePayables", "4")
    assert value(st(*SHEET, *FLOWS, tagged, owed), "lease_payments") == 10 * M


def test_s407_ac6_a_fish_farmers_own_gain():
    gain = flow("GainsLossesOnFairValueAdjustmentBiologicalAssets", "5")
    body = [*INCOME, TOP[1], gain]
    assert value(st(*body), "living_stock_gains") == 5 * M
    assert (
        "living_stock_gains"
        not in st(*body, flow("pip:FairValueGainFishInSea", "20")).lines
    )
    add_back = flow("pip:AdjustmentsForFairValueBiomass", "5")
    assert value(st(*body, add_back), "living_stock_gains") == 5 * M
    assert (
        "living_stock_gains"
        not in st(*INCOME, TOP[1], flow("pip:NetFairValueAdjustment", "9")).lines
    )
