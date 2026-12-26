"""S112-T6: the reader's two tax lines and its new version (S112-AC3's input). Made-up reports of PIP (D-009)."""

from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy.orm import Session

from app.facts.filings import store
from app.facts.filings.extraction.ifrs_statement import read_statement
from app.facts.filings.extraction.ix_document import read_report
from app.models.filings import Filing
from tests.integration.test_s407_report_store import (
    Y25,
    company,
    db,
    listed,
    save,
    year,
)
from tests.ix_report import num, report

__all__ = ["db"]

PBT = "ProfitLossBeforeTax"
TAX = "IncomeTaxExpenseContinuingOperations"
GOING_ON = "ProfitLossFromContinuingOperations"
STOPPED = "ProfitLossFromDiscontinuedOperations"


def read(**flows: str) -> dict[str, Decimal]:
    """The tax lines of one year, NOK million in print. A value starting with "-" is tagged negative."""
    body = [num("ifrs-full:Assets", "1,000", ctx="e25")]
    for name, text in flows.items():
        sign = 'sign="-"' if text.startswith("-") else ""
        body.append(num(f"ifrs-full:{name}", text.lstrip("-"), extra=sign))
    lines = read_statement(read_report(report(*body)), date(2025, 12, 31)).lines
    return {
        name: line.value / 1_000_000
        for name, line in lines.items()
        if name in ("profit_before_tax", "income_tax")
    }


BOTH = {"profit_before_tax": Decimal(60), "income_tax": Decimal(10)}
ONLY_BEFORE = {"profit_before_tax": Decimal(60)}


@pytest.mark.parametrize(
    ("flows", "found"),
    [
        ({PBT: "60", TAX: "10", "ProfitLoss": "50"}, BOTH),
        ({PBT: "60", TAX: "10", GOING_ON: "50", "ProfitLoss": "33"}, BOTH),
        ({PBT: "60", TAX: "10", "ProfitLoss": "33", STOPPED: "-17"}, BOTH),
        # half a unit of the last printed place for each of the three
        ({PBT: "60", TAX: "10", "ProfitLoss": "51"}, BOTH),
        ({PBT: "60", TAX: "10", "ProfitLoss": "52"}, ONLY_BEFORE),
        # a wrong sign is left out
        ({PBT: "60", TAX: "-10", "ProfitLoss": "50"}, ONLY_BEFORE),
        # a refund
        (
            {PBT: "60", TAX: "-10", "ProfitLoss": "70"},
            {"profit_before_tax": Decimal(60), "income_tax": Decimal(-10)},
        ),
        # nothing to check it against
        ({PBT: "60", TAX: "10"}, ONLY_BEFORE),
        ({TAX: "10", "ProfitLoss": "50"}, {}),
        ({PBT: "60", "ProfitLoss": "50"}, ONLY_BEFORE),
    ],
)
def test_s112_ac3_the_reader_gives_the_two_tax_lines(
    flows: dict[str, str], found: dict[str, Decimal]
) -> None:
    assert read(**flows) == found


def test_s112_ac3_a_stopped_business_that_is_only_hinted_at_gives_no_tax() -> None:
    held = num(
        "ifrs-full:LiabilitiesIncludedInDisposalGroupsClassifiedAsHeldForSale",
        "5",
        ctx="e25",
    )
    body = [
        num("ifrs-full:Assets", "1,000", ctx="e25"),
        num(f"ifrs-full:{PBT}", "60"),
        num(f"ifrs-full:{TAX}", "10"),
        num("ifrs-full:ProfitLoss", "50"),
        held,
    ]
    lines = read_statement(read_report(report(*body)), date(2025, 12, 31)).lines
    assert "profit_before_tax" in lines and "income_tax" not in lines


def test_s112_ac3_a_tax_line_printed_twice_differently_is_not_there() -> None:
    body = [
        num("ifrs-full:Assets", "1,000", ctx="e25"),
        num(f"ifrs-full:{PBT}", "60"),
        num(f"ifrs-full:{TAX}", "10"),
        num(f"ifrs-full:{TAX}", "11"),
        num("ifrs-full:ProfitLoss", "50"),
    ]
    lines = read_statement(read_report(report(*body)), date(2025, 12, 31)).lines
    assert "income_tax" not in lines


def test_s112_ac3_the_new_version_reads_each_report_once_more(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert store.READER_VERSION == "ifrs_lines_v1+tax_lines_v1"
    assert len(store.READER_VERSION) <= Filing.reader_version.type.length  # type: ignore[attr-defined]
    pip: uuid.UUID = company(db, "PIP")
    with monkeypatch.context() as before:
        before.setattr(store, "READER_VERSION", "ifrs_lines_v1")
        save(db, pip, listed("200"), year(Y25, 70))
    assert store.known_reports(db, pip) == {}
    save(db, pip, listed("200"), year(Y25, 75))
    assert store.known_reports(db, pip) == {"200": "read"}
    assert (
        store.filing_for_each_year(db, pip)[Y25].reader_version == store.READER_VERSION
    )
