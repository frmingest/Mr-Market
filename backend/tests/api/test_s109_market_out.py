"""S109-T2: search and follow at the API. Criteria: S109-AC2 to AC5, AC11 and AC12.

The source is replaced by fakes that record every call; sockets are refused. Made-up companies and numbers only.
"""

from __future__ import annotations

import json
import logging
import threading
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from decimal import Decimal

import pytest
from sqlalchemy import event, select
from yfinance.config import YfConfig
from yfinance.data import YfData

from app.facts.market.close_batch import Close, Empty, Failed, Refused
from app.facts.market.company_search import CompanyRow
from app.models.followed import Followed
from app.models.world_facts import Company, PricePoint
from app.providers import yfinance_search
from app.providers.yfinance_provider import YFinanceMarketDataProvider, failures_shown
from app.world.sample_guard import REFUSED
from tests.api.market_town import TODAY, URL, follow, listed, stop
from tests.api.test_s404_holdings_route import FILE_A, Town, _town
from tests.integration.price_job_helpers import no_outside_call

__all__ = ["no_outside_call"]  # autouse fixture: sockets refused

FIND = f"{URL}/search"
FOLLOW = f"{URL}/followed"
REAL_CLOSES = YFinanceMarketDataProvider.latest_closes
JSON = {"Content-Type": "application/json"}
LAST = date(2026, 12, 4)
ROWS = [
    CompanyRow("PIP.OL", "OSL", "EQUITY", "Pip's Lemonade"),
    CompanyRow("PIPL.L", "LSE", "EQUITY", "Pip London"),
    CompanyRow("PIPX.OL", "OSL", "WARRANT", "Pip warrant"),
    CompanyRow("DEMO", "PCX", "ETF", "Demo fund"),
]


@dataclass
class Yahoo:
    rows: object = field(default_factory=lambda: list(ROWS))
    close: object = field(default_factory=lambda: Close(Decimal(40), "NOK", LAST))
    searched: list[str] = field(default_factory=list)
    asked: list[list[str]] = field(default_factory=list)


@pytest.fixture()
def yahoo(monkeypatch: pytest.MonkeyPatch) -> Yahoo:
    y = Yahoo()

    def search(text: str) -> object:
        y.searched.append(text)
        return y.rows

    def closes(_: object, symbols: list[str], now: datetime) -> dict[str, object]:
        y.asked.append(symbols)
        return {s: y.close for s in symbols}

    monkeypatch.setattr(yfinance_search, "search_companies", search)
    monkeypatch.setattr(YFinanceMarketDataProvider, "latest_closes", closes)
    return y


@pytest.fixture()
def town(yahoo: Yahoo) -> Iterator[Town]:
    t = _town()
    with t.client:
        yield t


def find(t: Town, text: object = "pip"):  # type: ignore[no-untyped-def]
    return t.client.post(FIND, json={"text": text})


def press_follow(t: Town, symbol: object = "PIP.OL"):  # type: ignore[no-untyped-def]
    return t.client.post(FOLLOW, json={"symbol": symbol})


def refused(r, status: int, code: str) -> None:  # type: ignore[no-untyped-def]
    assert (r.status_code, r.json()) == (status, {"error": code})
    assert r.headers["cache-control"] == "no-store"


# S109-AC2, AC3 ----------------------------------------------------------------------------


def test_s109_ac2_search_answers_name_symbol_and_market_only(
    town: Town, yahoo: Yahoo
) -> None:
    r = find(town, "  pip ")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    assert r.json() == {
        "listings": [
            {"name": "Pip's Lemonade", "symbol": "PIP.OL", "market": "Oslo"},
            {"name": "Demo fund", "symbol": "DEMO", "market": "US"},
        ]
    }
    assert yahoo.searched == ["pip"]
    assert yahoo.asked == []  # no price is asked for


def test_s109_ac2_no_match_is_an_empty_list(town: Town, yahoo: Yahoo) -> None:
    yahoo.rows = [ROWS[1]]
    assert find(town).json() == {"listings": []}


def test_s109_ac3_limits_call_nothing(town: Town, yahoo: Yahoo) -> None:
    for bad in ("p", " p ", "p" * 41, ""):
        refused(find(town, bad), 422, "length")
    assert yahoo.searched == []
    for _ in range(20):
        assert find(town).status_code == 200
    refused(find(town), 429, "wait")
    assert len(yahoo.searched) == 20
    town.clock.now += timedelta(minutes=9, seconds=59)
    refused(find(town), 429, "wait")
    town.clock.now += timedelta(seconds=1)
    assert find(town).status_code == 200
    assert len(yahoo.searched) == 21


def test_s109_ac4_a_search_with_no_answer_says_so(town: Town, yahoo: Yahoo) -> None:
    yahoo.rows = Failed("ConnectionError")
    refused(find(town), 502, "no_answer")
    refused(press_follow(town), 409, "search_again")


@pytest.mark.parametrize("url", [FIND, FOLLOW])
@pytest.mark.parametrize(
    ("data", "status", "code"),
    [
        (b"", 422, "not_valid"),
        (b"quokka", 422, "not_valid"),
        (b'{"text": "\xff"}', 422, "not_valid"),
        (b"[]", 422, "not_valid"),
        (b'{"text": 7}', 422, "not_valid"),
        (b'{"symbol": 7}', 422, "not_valid"),
        (b'{"text": "pip", "symbol": "PIP.OL"}', 422, "not_valid"),
        (b"[" * 1_024, 422, "not_valid"),
        (b"x" * 1_025, 413, "too_big"),
    ],
)
def test_s109_ac12_a_broken_body_calls_nobody(
    town: Town, yahoo: Yahoo, url: str, data: bytes, status: int, code: str
) -> None:
    refused(town.client.post(url, content=data, headers=JSON), status, code)
    plain = {"Content-Type": "text/plain"}
    refused(town.client.post(url, content=data, headers=plain), 422, "not_valid")
    assert (yahoo.searched, yahoo.asked) == ([], [])


# S109-AC4 ---------------------------------------------------------------------------------


def test_s109_ac4_follow_stores_company_price_and_follow(
    town: Town, yahoo: Yahoo
) -> None:
    find(town)
    r = press_follow(town)
    assert r.status_code == 201
    assert r.headers["cache-control"] == "no-store"
    item = r.json()
    assert item["price"] == {
        "amount": "40",
        "currency": "NOK",
        "source": "stored facts: price",
        "as_of": "2026-12-04",
        "reason": None,
    }
    assert (item["name"], item["symbol"], item["market"], item["held"]) == (
        "Pip's Lemonade",
        "PIP.OL",
        "Oslo",
        False,
    )
    assert listed(town) == [item]
    assert yahoo.asked == [["PIP.OL"]]
    with town.factory() as db:
        company = db.scalars(select(Company)).one()
        assert (
            company.ticker,
            company.exchange,
            company.instrument_type,
            company.currency,
            company.isin,
        ) == ("PIP.OL", "OSLO", "stock", "NOK", None)
        point = db.scalars(select(PricePoint)).one()
        assert (point.value, point.as_of, point.source) == (
            Decimal(40),
            LAST,
            YFinanceMarketDataProvider.name,
        )


NO_CLOSE: dict[str, tuple[object, int, str]] = {
    "failed": (Failed("ConnectionError"), 502, "no_answer"),
    "empty": (Empty(), 422, "no_price"),
    "refused": (Refused(), 422, "no_price"),
    "no_currency": (Close(Decimal(40), None, LAST), 422, "no_price"),
    "pence": (Close(Decimal(40), "GBp", LAST), 422, "no_price"),
    "zero": (Close(Decimal(0), "NOK", LAST), 422, "no_price"),
    "nan": (Close(Decimal("NaN"), "NOK", LAST), 422, "no_price"),
}


@pytest.mark.parametrize("case", NO_CLOSE)
def test_s109_ac4_follow_stores_all_or_nothing(
    town: Town, yahoo: Yahoo, case: str
) -> None:
    yahoo.close, status, code = NO_CLOSE[case]
    find(town)
    before = town.dump()
    refused(press_follow(town), status, code)
    assert town.dump() == before
    assert yahoo.asked == [["PIP.OL"]]


def test_s109_ac4_a_failed_store_stores_nothing(town: Town) -> None:
    find(town)
    before = town.dump()

    def breaks(session: object) -> None:
        raise ValueError("quokka")

    event.listen(town.factory, "before_commit", breaks)
    r = press_follow(town)
    event.remove(town.factory, "before_commit", breaks)
    refused_body = (r.status_code, r.json())
    assert refused_body == (500, {"error": "failed"})
    assert town.dump() == before


def test_s109_ac4_followed_again_after_a_stop_keeps_one_company(
    town: Town, yahoo: Yahoo
) -> None:
    find(town)
    first = press_follow(town).json()
    assert stop(town, first["id"]).status_code == 204
    again = press_follow(town)
    assert again.status_code == 201
    counts = [town.count(m) for m in (Company, PricePoint, Followed)]
    assert counts == [1, 1, 1]
    # another currency than the stored company's is a mismatch, never a second meaning for its prices
    stop(town, again.json()["id"])
    yahoo.close = Close(Decimal(4), "USD", TODAY)
    refused(press_follow(town), 422, "no_price")
    assert town.count(PricePoint) == 1


def test_s109_ac4_a_us_fund_is_stored_as_one(town: Town, yahoo: Yahoo) -> None:
    yahoo.close = Close(Decimal("20.25"), "USD", LAST)
    find(town)
    r = press_follow(town, "DEMO").json()
    assert (r["market"], r["price"]["currency"]) == ("US", "USD")
    with town.factory() as db:
        company = db.scalars(select(Company)).one()
        assert (company.exchange, company.instrument_type) == ("US", "fund")


def test_s109_ac4_a_source_that_is_down_is_not_a_missing_price(
    town: Town, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The real provider and library with the network cut: yfinance alone would answer "no prices"."""
    monkeypatch.setattr(YFinanceMarketDataProvider, "latest_closes", REAL_CLOSES)

    def down(*_: object, **__: object) -> None:
        raise ConnectionError("quokka")

    monkeypatch.setattr(YfData, "get", down)
    monkeypatch.setattr(YfData, "cache_get", down)
    hidden = YfConfig.debug.hide_exceptions
    find(town)
    refused(press_follow(town), 502, "no_answer")
    assert YfConfig.debug.hide_exceptions == hidden
    assert town.count(Company) == 0


def test_s109_ac4_two_presses_at_once_leave_the_library_as_it_was() -> None:
    before = YfConfig.debug.hide_exceptions
    inside, leave, seen = threading.Event(), threading.Event(), []

    def first() -> None:
        with failures_shown():
            inside.set()
            leave.wait(5)

    def second() -> None:
        with failures_shown():
            seen.append(YfConfig.debug.hide_exceptions)

    a, b = threading.Thread(target=first), threading.Thread(target=second)
    a.start()
    assert inside.wait(5)
    b.start()
    b.join(0.1)
    assert seen == []  # it waits
    leave.set()
    a.join(5)
    b.join(5)
    assert seen == [False]
    assert YfConfig.debug.hide_exceptions == before


def test_s109_ac15_follow_presses_are_limited_too(town: Town, yahoo: Yahoo) -> None:
    yahoo.close = Empty()
    find(town)
    for _ in range(20):
        refused(press_follow(town), 422, "no_price")
    refused(press_follow(town), 429, "wait")
    assert len(yahoo.asked) == 20


# S109-AC5 ---------------------------------------------------------------------------------


def _hold_pip(t: Town) -> None:
    assert t.upload(FILE_A).status_code == 200
    with t.factory() as db:
        rows = db.scalars(select(Company)).all()
        next(c for c in rows if c.name == "Pip's Lemonade ASA").price_symbol = "PIP.OL"
        db.commit()


@pytest.mark.parametrize("case", ["held", "followed", "full"])
def test_s109_ac5_refusals(town: Town, yahoo: Yahoo, case: str) -> None:
    if case == "held":
        _hold_pip(town)
    elif case == "followed":
        follow(town, "Pip's Lemonade", "PIP.OL")
    else:
        for i in range(12):
            follow(town, f"Demo {i}", f"DEMO{i}", "US")
    find(town)
    before = town.dump()
    refused(press_follow(town, "pip.ol"), 409, case)
    assert town.dump() == before
    assert yahoo.asked == []


@pytest.mark.parametrize("symbol", ["PIPL.L", "PIPX.OL", "NOSUCH", "x; DROP", "é", ""])
def test_s109_ac5_only_the_last_searchs_listings(
    town: Town, yahoo: Yahoo, symbol: str
) -> None:
    refused(press_follow(town), 409, "search_again")  # no search yet
    find(town)
    refused(press_follow(town, symbol), 409, "search_again")
    town.clock.now += timedelta(minutes=30)
    refused(press_follow(town), 409, "search_again")  # too long ago
    assert town.count(Followed) == 0
    assert yahoo.asked == []


def test_s109_ac5_the_twelfth_is_taken(town: Town) -> None:
    for i in range(11):
        follow(town, f"Demo {i}", f"DEMO{i}", "US")
    find(town)
    assert press_follow(town).status_code == 201
    refused(press_follow(town, "DEMO"), 409, "full")


def test_s109_ac5_held_while_the_source_was_asked(
    town: Town, yahoo: Yahoo, monkeypatch: pytest.MonkeyPatch
) -> None:
    """An upload that lands during the call is seen by the second check."""
    find(town)

    def closes(_: object, symbols: list[str], now: datetime) -> dict[str, object]:
        _hold_pip(town)
        return {s: yahoo.close for s in symbols}

    monkeypatch.setattr(YFinanceMarketDataProvider, "latest_closes", closes)
    refused(press_follow(town), 409, "held")
    assert town.count(Followed) == 0


# S109-AC11, AC12 --------------------------------------------------------------------------


def test_s109_ac11_markup_is_plain_text_from_search_to_list(
    town: Town, yahoo: Yahoo
) -> None:
    name = "<img src=x onerror=alert(1)>"
    yahoo.rows = [
        CompanyRow("PIP.OL", "OSL", "EQUITY", "\x00" + name),
        CompanyRow("PIP OL", "OSL", "EQUITY", "Malformed"),
    ]
    assert [x["name"] for x in find(town).json()["listings"]] == [name]
    r = press_follow(town)
    assert r.headers["content-type"] == "application/json"
    assert (r.json()["name"], listed(town)[0]["name"]) == (name, name)


def test_s109_ac12_closed_and_quiet(
    town: Town, yahoo: Yahoo, caplog: pytest.LogCaptureFixture
) -> None:
    yahoo.rows = [CompanyRow("QUOKKA.OL", "OSL", "EQUITY", "Quokka Kites")]
    with caplog.at_level(logging.DEBUG):
        find(town, "quokka kites")
        find(town, "q")
        press_follow(town, "QUOKKB.OL")
        yahoo.close = Failed("ConnectionError")
        press_follow(town, "QUOKKA.OL")
        yahoo.close = Close(Decimal("4113.25"), "NOK", LAST)
        press_follow(town, "QUOKKA.OL")
        yahoo.rows = Failed("TimeoutError")
        find(town, "quokka kites")
    names = ("app.api.market", "app.api.market_out")
    ours = [r.getMessage() for r in caplog.records if r.name in names]
    assert ours == [
        "market search: found=1",
        "market search: length",
        "market follow: search_again",
        "market follow: no_answer ConnectionError",
        "market follow: no_answer",
        "market follow: stored",
        "market search: no_answer TimeoutError",
        "market search: no_answer",
    ]
    lines = "\n".join(
        r.getMessage() for r in caplog.records if r.name.startswith(("app.", "yf"))
    ).lower()
    for secret in ("quokk", "4113", "kites"):
        assert secret not in lines


@pytest.mark.parametrize("url", [FIND, FOLLOW])
def test_s109_ac12_signed_out_or_sample_calls_nobody(yahoo: Yahoo, url: str) -> None:
    body = json.dumps({"text": "pip"})
    out, sample = _town(signed=False), _town(sample=True)
    with out.client, sample.client:
        assert out.client.post(url, content=body, headers=JSON).status_code == 401
        r = sample.client.post(url, content=body, headers=JSON)
        assert (r.status_code, r.json()) == (403, REFUSED)
    assert (yahoo.searched, yahoo.asked) == ([], [])
