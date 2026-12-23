"""S109-T2: the pure search rules, the last listings and the source's search call. Made-up companies (D-009)."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta

import pytest
import yfinance

from app.facts.market.close_batch import Failed
from app.facts.market.company_search import (
    CompanyListing,
    CompanyRow,
    clean_text,
    pick_listings,
)
from app.providers.yfinance_search import search_companies
from app.records.last_search import LastSearch
from tests.unit.test_s406_search import HOSTILE, Quote, fake

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=UTC)
PIP = CompanyRow("PIP.OL", "OSL", "EQUITY", "Pip's Lemonade")
MARKUP = "<script>alert('quokka')</script>\u202e\x00\x07"


def test_s109_ac2_oslo_and_us_only() -> None:
    rows = [
        PIP,
        CompanyRow("PIPL.L", "LSE", "EQUITY", "Pip London"),
        CompanyRow("PIPX.OL", "OSL", "WARRANT", "Pip warrant"),
        CompanyRow("DEMO", "PCX", "ETF", "Demo fund"),
        CompanyRow("OTCP", "PNK", "EQUITY", "Pip over the counter"),
        CompanyRow("PIP.OL", "OSL", "EQUITY", "The same again"),
        CompanyRow(".OL", "OSL", "EQUITY", "No ticker"),
    ]
    assert pick_listings(rows) == [
        CompanyListing("PIP.OL", "Oslo", "stock", "Pip's Lemonade"),
        CompanyListing("DEMO", "US", "fund", "Demo fund"),
    ]


def test_s109_ac2_the_first_eight_in_the_sources_order() -> None:
    rows = [
        CompanyRow(f"P{i}.OL", "OSL", "EQUITY", f"Pip {i}") for i in range(20, 0, -1)
    ]
    assert [x.symbol for x in pick_listings(rows)] == [
        f"P{i}.OL" for i in range(20, 12, -1)
    ]


@pytest.mark.parametrize(
    "row",
    [
        CompanyRow(None, "OSL", "EQUITY", "Pip"),
        CompanyRow(7, "OSL", "EQUITY", "Pip"),
        CompanyRow("PIP;DROP.OL", "OSL", "EQUITY", "Pip"),
        CompanyRow("P" * 21, "NYQ", "EQUITY", "Pip"),
        CompanyRow("PIP", ["NYQ"], "EQUITY", "Pip"),
        CompanyRow("PIP", "NYQ", ["EQUITY"], "Pip"),
        CompanyRow("PIP", "NYQ", "EQUITY", None),
        CompanyRow("PIP", "NYQ", "EQUITY", "\u200b\x00"),
    ],
)
def test_s109_ac11_a_malformed_row_is_left_out(row: CompanyRow) -> None:
    assert pick_listings([row]) == []


def test_s109_ac11_hostile_rows() -> None:
    [got] = pick_listings([CompanyRow("pip.ol", "OSL", "EQUITY", MARKUP + "x" * 300)])
    assert got.symbol == "PIP.OL"
    assert got.name.startswith("<script>alert('quokka')</script>xxx")
    assert len(got.name) == 80
    [half] = pick_listings([CompanyRow("PIP.OL", "OSL", "EQUITY", "Pip\ud800 Co")])
    assert half.name == "Pip Co"


@pytest.mark.parametrize(
    ("raw", "text"),
    [
        ("  pip \t lemonade ", "pip lemonade"),
        ("pi", "pi"),
        ("p" * 40, "p" * 40),
        ("p", None),
        (" p ", None),
        ("p" * 41, None),
        ("p" * 500, None),
        ("", None),
        ("\u200b\u200b\u200b", None),
        ("\ud800\ud800", None),
    ],
)
def test_s109_ac3_two_to_forty_characters(raw: str, text: str | None) -> None:
    assert clean_text(raw) == text


def test_s109_ac5_listings_are_kept_half_an_hour_per_session() -> None:
    last = LastSearch()
    [pip] = pick_listings([PIP])
    last.keep("a", [pip], NOW)
    assert last.find("a", "PIP.OL", NOW + timedelta(minutes=29, seconds=59)) == pip
    assert last.find("a", "PIP.OL", NOW + timedelta(minutes=30)) is None
    assert last.find("b", "PIP.OL", NOW) is None
    assert last.find("a", "DEMO", NOW) is None
    last.keep("a", [], NOW)  # a new search replaces the last one
    assert last.find("a", "PIP.OL", NOW) is None


# The source's call ---------------------------------------------------------------------------


def test_s109_ac2_the_search_reads_four_fields_and_asks_for_no_news(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    read: set[str] = set()
    data = {
        "symbol": "PIP.OL",
        "exchange": "OSL",
        "quoteType": "EQUITY",
        "longname": "Pip's Lemonade",
        "newsLink": HOSTILE,
        "regularMarketPrice": 40,
    }
    calls = fake(monkeypatch, [Quote(data, read), {"shortname": "Short"}])
    assert search_companies("pip") == [PIP, CompanyRow(None, None, None, "Short")]
    assert read == {"symbol", "exchange", "quoteType", "longname"}
    [(args, options)] = calls
    assert args == ("pip",)
    assert (options["max_results"], options["timeout"]) == (25, 8)
    assert options["news_count"] == options["lists_count"] == 0


@pytest.mark.parametrize("response", [{}, {"quotes": None}, "x"])
def test_s109_ac4_a_faulty_answer_is_failed(
    monkeypatch: pytest.MonkeyPatch, response: object
) -> None:
    fake(monkeypatch, [], response=response)
    assert search_companies("pip") == Failed("FaultyAnswer")


def test_s109_ac12_a_failed_search_keeps_the_text_out_of_the_log(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def raises(*_: object, **__: object) -> None:
        logging.getLogger("yfinance").error("quokka: failed")
        raise TimeoutError("quokka")

    monkeypatch.setattr(yfinance, "Search", raises)
    with caplog.at_level(logging.DEBUG):
        got = search_companies("quokka")
    assert got == Failed("TimeoutError")
    assert "quokka" not in repr(got) + caplog.text
