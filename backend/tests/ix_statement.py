"""Made-up statements for the S407 tests: company PIP only (D-009). Amounts are NOK million."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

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

FLOWS = [
    flow("CashFlowsFromUsedInOperatingActivities", "90"),
    flow("CashFlowsFromUsedInInvestingActivities", "40", extra='sign="-"'),
    flow("CashFlowsFromUsedInFinancingActivities", "30", extra='sign="-"'),
]

NO_LEASE = [bs("DeferredTaxLiabilities", "150"), NONCURRENT[2]]

INCOME = [flow("ProfitLossBeforeTax", "60"), flow("ProfitLoss", "50")]


def one(line: str, *body: str) -> tuple[Decimal | None, str | None]:
    statement = st(*body, bs("Assets", "1,000"))
    found = statement.lines.get(line)
    return (None, None) if found is None else (found.value / M, found.how)
