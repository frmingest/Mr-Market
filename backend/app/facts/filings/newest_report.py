"""Which yearly reports to read, and which one speaks for a year (S407 plan, decisions 3 and 10).

Pure. Newest means published last; two published at the same moment go by message id.
"""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping
from datetime import date, datetime
from typing import Protocol

from app.engine.tables import filings_v1 as t
from app.engine.world_rules.tagged_lines_v1 import NONE_PRINTED
from app.facts.filings.extraction.ifrs_statement import Statement

# Lines of a year's activity. A balance sheet alone (an opening one, say) is not a year.
_CLOSING_LINES = frozenset(
    {
        "total_equity",
        "ordinary_equity",
        "total_assets",
        "cash",
        "borrowings",
        "shares",
    }
)
# S112's tax lines came later: a year with only these beside its balance sheet stays with the older, fuller report.
_TAX_LINES = frozenset({"profit_before_tax", "income_tax"})


class Published(Protocol):
    """An announcement, listed now or stored earlier."""

    @property
    def message_id(self) -> str: ...

    @property
    def published_at(self) -> datetime: ...


def _age_key(report: Published) -> tuple[datetime, int, str]:
    # Ids are numbers written as text: a longer one is a later one.
    return report.published_at, len(report.message_id), report.message_id


def newest_first[R: Published](reports: Iterable[R]) -> list[R]:
    return sorted(reports, key=_age_key, reverse=True)


def reports_to_read[R: Published](
    listed: Iterable[R], known: Collection[str]
) -> list[R]:
    """The newest four, without those already read or refused by these reading rules. Newest first."""
    unique = {report.message_id: report for report in listed}
    newest = newest_first(unique.values())[: t.REPORTS_READ]
    return [report for report in newest if report.message_id not in known]


def years_covered(read: Iterable[Statement], published_on: date) -> list[date]:
    """The years a report speaks for, newest first: those with a balance sheet and a year's activity.

    Its own year, the newest that had ended when it came out, always counts, however little it says: a gap
    there is unknown, not a reason to look back.
    """
    ended = sorted(
        (s for s in read if s.year_end <= published_on),
        key=lambda s: s.year_end,
        reverse=True,
    )
    return [
        s.year_end
        for i, s in enumerate(ended)
        if i == 0
        or any(
            name not in _CLOSING_LINES | _TAX_LINES and line.how != NONE_PRINTED
            for name, line in s.lines.items()
        )
    ]


def report_for_each_year[R: Published](
    covering: Mapping[date, Collection[R]],
) -> dict[date, R]:
    """For each year, the newest of the reports that cover it. All its lines come from that one."""
    return {
        year: newest_first(reports)[0] for year, reports in covering.items() if reports
    }
