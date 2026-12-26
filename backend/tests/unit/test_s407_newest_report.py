"""S407-T3: which reports are read, and which one speaks for a year. Made-up company PIP (D-009)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from app.engine.world_rules.wall_lines_v1 import wall_lines
from app.facts.filings.extraction.ifrs_statement import Statement, StatementLine
from app.facts.filings.newest_report import (
    newest_first,
    report_for_each_year,
    reports_to_read,
    years_covered,
)
from tests.ix_statement import Y24, Y25, bs, flow, st

SPRING = datetime(2026, 4, 1, 8, tzinfo=UTC)
OUT = SPRING.date()


@dataclass(frozen=True)
class Report:
    message_id: str
    published_at: datetime = SPRING


def yearly(count: int) -> list[Report]:
    return [
        Report(str(100 + i), SPRING - timedelta(days=365 * i)) for i in range(count)
    ]


def test_s407_ac9_the_newest_four_then_nothing() -> None:
    listed = yearly(6)
    assert reports_to_read(reversed(listed), set()) == listed[:4]
    assert reports_to_read([*listed, *listed], set()) == listed[:4]
    assert reports_to_read(listed, {"100", "101", "102", "103"}) == []
    assert reports_to_read([], set()) == []


def test_s407_ac9_a_known_report_makes_no_room_for_a_fifth() -> None:
    listed = yearly(6)
    assert reports_to_read(listed, {"100", "102"}) == [listed[1], listed[3]]


def test_s407_ac8_the_newest_report_wins_each_year() -> None:
    old, new = Report("300", SPRING - timedelta(days=365)), Report("20")
    corrected = Report("21", SPRING + timedelta(days=9))
    y23 = date(2023, 12, 31)
    chosen = report_for_each_year({Y25: [new], Y24: [old, new], y23: [old]})
    assert chosen == {Y25: new, Y24: new, y23: old}
    chosen = report_for_each_year({Y25: [corrected, new], Y24: [old, corrected, new]})
    assert chosen == {Y25: corrected, Y24: corrected}
    assert report_for_each_year({Y25: []}) == {}


def test_s407_ac8_the_same_moment_goes_by_message_id() -> None:
    low, high = Report("99999"), Report("100000")
    assert newest_first([low, high]) == newest_first([high, low]) == [high, low]
    assert newest_first([Report("100001"), high])[0] == Report("100001")


PROFIT = "ProfitLossFromOperatingActivities"
THIS_YEAR = [bs("Assets", "1,000"), flow(PROFIT, "70")]
LAST_SHEET = bs("Assets", "900", ctx="e24")


def test_s407_ac5_a_report_covers_the_years_it_gives_in_full() -> None:
    both = [*THIS_YEAR, LAST_SHEET, flow(PROFIT, "60", ctx="y24")]
    read = [st(*both, year=Y24), st(*both)]
    assert years_covered(read, OUT) == [Y25, Y24]
    only_sheet = [*THIS_YEAR, LAST_SHEET]
    read = [st(*only_sheet), st(*only_sheet, year=Y24)]
    assert years_covered(read, OUT) == [Y25]


def test_s112_ac3_tax_lines_alone_never_take_a_year_from_an_older_report() -> None:
    tax = [
        flow("ProfitLossBeforeTax", "60", ctx="y24"),
        flow("IncomeTaxExpenseContinuingOperations", "10", ctx="y24"),
        flow("ProfitLossFromContinuingOperations", "50", ctx="y24"),
    ]
    body = [*THIS_YEAR, LAST_SHEET, *tax]
    older = st(*body, year=Y24)
    assert {"profit_before_tax", "income_tax"} <= set(older.lines)
    assert years_covered([st(*body), older], OUT) == [Y25]


def test_s407_ac5_a_zero_nobody_printed_is_no_activity() -> None:
    def older(how: str) -> Statement:
        line = StatementLine(Decimal(0), None, how, "NOK")
        return Statement(Y24, "NOK", {"lease_payments": line}, False)

    own = st(*THIS_YEAR)
    assert years_covered([own, older("none printed")], OUT) == [Y25]
    assert years_covered([own, older("tag")], OUT) == [Y25, Y24]


def test_s407_ac5_its_own_year_counts_even_with_nothing_clear() -> None:
    body = [flow(PROFIT, "70"), LAST_SHEET, flow(PROFIT, "60", ctx="y24")]
    own = st(*body)
    assert own.lines == {}
    assert years_covered([own, st(*body, year=Y24)], OUT) == [Y25, Y24]


def test_s407_ac5_a_year_not_yet_over_when_published_is_no_year() -> None:
    both = [*THIS_YEAR, LAST_SHEET, flow(PROFIT, "60", ctx="y24")]
    read = [st(*both), st(*both, year=Y24)]
    assert years_covered(read, date(2025, 12, 30)) == [Y24]
    assert years_covered(read, date(2024, 1, 1)) == []


def test_s407_ac5_two_reports_never_mix_in_one_year() -> None:
    """The newer report restates 2024 without depreciation: 2024's EBITDA is unknown, not the older one's."""
    wear = "DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss"
    new, old = Report("200"), Report("100", SPRING - timedelta(days=365))
    newer = [*THIS_YEAR, LAST_SHEET, flow(PROFIT, "60", ctx="y24")]
    older = [
        LAST_SHEET,
        flow("ProfitLossBeforeTax", "50", ctx="y24"),
        flow("ProfitLoss", "40", ctx="y24"),
        flow(PROFIT, "55", ctx="y24"),
        flow(wear, "30", ctx="y24"),
    ]
    read = {
        new: {y: st(*newer, year=y) for y in (Y25, Y24)},
        old: {Y24: st(*older, year=Y24)},
    }
    covering: dict[date, list[Report]] = {}
    for report, years in read.items():
        for year in years_covered(years.values(), report.published_at.date()):
            covering.setdefault(year, []).append(report)
    chosen = report_for_each_year(covering)
    assert chosen == {Y25: new, Y24: new}
    lines = {y: wall_lines(read[r][y].lines, None) for y, r in chosen.items()}
    assert wall_lines(read[old][Y24].lines, None)["ebitda"].value == 85_000_000
    assert lines[Y24]["ebitda"].value is None
