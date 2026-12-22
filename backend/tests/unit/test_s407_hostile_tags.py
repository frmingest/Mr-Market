"""S407-T2: tag names from outside cannot stall the reader (S407-AC12). Made-up PIP only (D-009)."""

from __future__ import annotations

import time
import tracemalloc

import pytest

from app.facts.filings.extraction.ix_document import read_report
from app.facts.filings.extraction.ix_file import ReportUnreadableError
from tests.ix_report import CONTEXTS, context, report
from tests.ix_statement import FLOWS, SHEET, TOP, Y25, bs, flow, st


def test_s407_ac12_hostile_file_a_very_long_tag_name():
    with pytest.raises(ReportUnreadableError):
        read_report(report(*TOP, bs("pip:" + "BorrowingAnd" * 2_000, "1")))


def test_s407_ac12_hostile_file_too_many_tags():
    with pytest.raises(ReportUnreadableError):
        read_report(report(*TOP, *(bs(f"pip:A{i}", "1") for i in range(20_001))))


def test_s407_ac12_hostile_file_many_years_and_lost_periods_stay_small():
    years = "".join(context(f"h{y}", f"{y}-01-01/{y}-12-31") for y in range(1000, 3000))
    lost = [bs(f"pip:A{i}", "1", ctx="nowhere") for i in range(3_000)]
    tracemalloc.start()
    read = read_report(report(*TOP, *lost, contexts=CONTEXTS + years))
    _, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    assert len(read.unclear(Y25)) == 3_000
    assert peak < 60_000_000


def test_s407_ac12_hostile_file_names_at_the_limit_are_matched_quickly():
    names = [
        "Borrowing" + "AndLease" * 60,
        "Lease" + "AndBorrowing" * 40,
        "Purchase" * 60,
        "Payments" + "Lease" * 95,
    ]
    lines = [bs(f"pip:{n[:480]}{i}", "1") for i in range(100) for n in names]
    flows = [flow(f"pip:{n[:480]}{i}", "1") for i in range(100, 200) for n in names]
    began = time.perf_counter()
    st(*SHEET, *FLOWS, *lines, *flows)
    assert time.perf_counter() - began < 5
