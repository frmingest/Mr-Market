"""Made-up filed years for the S503 tests: company PIP only (D-009)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from app.engine.world_rules.worth_for_v1 import ReportedYear, WorthResult, worth_for

D = Decimal
M = 1_000_000
RUN = date(2026, 6, 6)
OUT = date(2026, 4, 1)
Y25 = date(2025, 12, 31)


@dataclass(frozen=True)
class Line:
    value: Decimal
    currency: str | None = "NOK"
    decimals: int | None = -6
    how: str = "tag"


def nok(millions: str, currency: str = "NOK") -> Line:
    return Line(D(millions) * M, currency)


SHARES = Line(D(10 * M), None, 0)


def eps(text: str, decimals: int | None = 2) -> Line:
    return Line(D(text), "NOK", decimals)


def lines(
    earned: str, currency: str = "NOK", **changed: Line | None
) -> dict[str, Line]:
    """Six lines that come to `earned` million: profit + 5 - 1 - 2 - 1 - 0."""
    figures: dict[str, Line | None] = {
        "profit_to_ordinary": Line((D(earned) - 1) * M, currency),
        "depreciation_and_impairment": nok("5", currency),
        "discontinued_profit": nok("1", currency),
        "capital_spending": nok("2", currency),
        "lease_payments": nok("1", currency),
        "decommissioning_payments": nok("0", currency),
        "shares": SHARES,
        **changed,
    }
    return {name: line for name, line in figures.items() if line is not None}


def year(
    end: int | date,
    filed: dict[str, Line],
    *,
    currency: str | None = "NOK",
    bank: bool | None = False,
) -> ReportedYear:
    year_end = end if isinstance(end, date) else date(end, 12, 31)
    out = date(year_end.year + 1, 4, 1) if year_end.month == 12 else OUT
    return ReportedYear(year_end, out, currency, filed, bank)


def pip(*earned: str, **newest: Line | None) -> list[ReportedYear]:
    first = 2025 - len(earned) + 1
    years = [year(first + i, lines(e)) for i, e in enumerate(earned)]
    return [*years[:-1], year(2025, lines(earned[-1], **newest))]


STEADY = ("10", "10.4", "10.8", "11.2", "11.7")


def shown(result: WorthResult) -> tuple[str, ...]:
    assert result.worth is not None, result.reason
    return str(result.worth.low), str(result.worth.middle), str(result.worth.high)


def reason(years: list[ReportedYear], run_day: date = RUN) -> str | None:
    result = worth_for(years, [], run_day)
    assert result.worth is None and result.currency is None
    return result.reason


BANK_LINES = {
    "profit_to_ordinary": nok("120"),
    "ordinary_equity": nok("1000"),
    "shares": SHARES,
    "basic_eps": eps("12.00"),
}


def bank(count: int = 3, **newest: Line | None) -> list[ReportedYear]:
    last = {n: x for n, x in {**BANK_LINES, **newest}.items() if x is not None}
    older = [year(2025 - i, BANK_LINES, bank=True) for i in range(1, count)]
    return [*older, year(2025, last, bank=True)]
