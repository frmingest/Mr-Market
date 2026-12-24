"""S110-T1: the library's two routes. Criteria: S110-AC3, AC4, AC6, AC7 and AC8, at the API.

TestClient, in-memory SQLite, sockets refused, a clock that starts on 2026-12-07. Companies and figures are made up.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models.filings import Filing
from app.models.followed import Followed
from app.records import library_read
from app.records.library import LINES, Report, newsweb_link, shelf
from tests.api.library_town import (
    NEWSWEB,
    URL,
    Y23,
    Y24,
    Y25,
    book,
    hold,
    report,
    shelves,
    year,
)
from tests.api.market_town import follow
from tests.api.test_s404_holdings_route import Town, _town
from tests.integration.price_job_helpers import no_outside_call
from tests.statement_watch import StatementWatcher

__all__ = ["no_outside_call"]  # autouse fixture: sockets refused

OUT = datetime(2026, 3, 20, 7, tzinfo=UTC)
A_YEAR_AGO = OUT - timedelta(days=365)
PIP = "Pip's Lemonade"


@pytest.fixture()
def town() -> Iterator[Town]:
    t = _town()
    with t.client:
        yield t


def pip(t: Town) -> uuid.UUID:
    return hold(t, PIP)[PIP]


def figures(y: dict) -> dict[str, str | None]:  # type: ignore[type-arg]
    return {f["line"]: f["value"] for f in y["figures"]}


# S110-AC3 ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("stored", "refused", "state"),
    [
        ({}, False, "not_read"),
        ({}, True, "refused"),
        ({"exchange": "NYSE"}, False, "not_oslo"),
        ({"instrument_type": "equity_fund"}, False, "fund"),
        ({"instrument_type": "fund", "exchange": None}, False, "fund"),
        ({"exchange": None}, False, "exchange_unknown"),
        ({"exchange": "LSE"}, True, "exchange_unknown"),
        ({"instrument_type": None}, False, "not_read"),
    ],
)
def test_s110_ac3_states(
    town: Town, stored: dict[str, str | None], refused: bool, state: str
) -> None:
    ids = hold(town, "DEMO-1", **stored)
    if refused:
        report(town, ids["DEMO-1"], "500", OUT)
    assert shelves(town)["DEMO-1"] == {
        "id": str(ids["DEMO-1"]),
        "name": "DEMO-1",
        "state": state,
        "year": None,
        "too_old": False,
        "newer_refused": False,
    }
    assert town.client.get(f"{URL}/{ids['DEMO-1']}").status_code == 404


def test_s110_ac3_a_read_report_shows_its_newest_year_in_name_order(town: Town) -> None:
    ids = hold(town, "Zebra Socks", PIP, "apple Carts")
    report(town, ids[PIP], "500", OUT, year(Y25), year(Y24))
    assert list(shelves(town)) == ["apple Carts", PIP, "Zebra Socks"]
    row = shelves(town)[PIP]
    assert (row["state"], row["year"], row["too_old"]) == ("read", 2025, False)
    assert row["newer_refused"] is False


def test_s110_ac3_a_newer_refused_report_is_said_an_older_one_is_not(
    town: Town,
) -> None:
    ids = hold(town, PIP, "DEMO-1")
    report(town, ids[PIP], "400", A_YEAR_AGO, year(Y24))
    report(town, ids[PIP], "500", OUT)
    report(town, ids["DEMO-1"], "401", A_YEAR_AGO)
    report(town, ids["DEMO-1"], "501", OUT, year(Y25))
    rows = shelves(town)
    assert (rows[PIP]["year"], rows[PIP]["newer_refused"]) == (2024, True)
    assert rows["DEMO-1"]["newer_refused"] is False
    assert book(town, ids[PIP])["newer_refused"] is True
    assert book(town, ids[PIP])["published_on"] == "2025-03-20"  # the read one's


def test_s110_ac3_a_report_past_18_months_is_too_old() -> None:
    def old(today: date) -> bool:
        return shelf(
            exchange="OSLO",
            instrument_type="stock",
            reports=[Report("1", OUT, True)],
            years=[Y24, Y23],
            today=today,
        ).too_old

    assert old(date(2026, 6, 30)) is False
    assert old(date(2026, 7, 1)) is True


def test_s110_ac3_read_wins_over_every_other_reason() -> None:
    got = shelf(
        exchange=None,
        instrument_type="equity_fund",
        reports=[Report("1", OUT, True)],
        years=[Y25],
        today=date(2026, 12, 7),
    )
    assert got.state == "read"


# S110-AC4 ---------------------------------------------------------------------------------


def test_s110_ac4_restated_year_and_gap(town: Town) -> None:
    c = pip(town)
    report(town, c, "400", A_YEAR_AGO, year(Y24, cash="11"), year(Y23, cash="7"))
    report(town, c, "500", OUT, year(Y25, "interest_paid"), year(Y24, cash="22"))
    b = book(town, c)
    assert [y["year_end"] for y in b["years"]] == [str(Y25), str(Y24), str(Y23)]
    assert [y["currency"] for y in b["years"]] == ["NOK"] * 3
    sources = [y["source"] for y in b["years"]]
    assert sources == ["newsweb:500", "newsweb:500", "newsweb:400"]
    newest, restated, older = map(figures, b["years"])
    assert (restated["cash"], older["cash"]) == ("22", "7")
    assert [f["line"] for f in b["years"][0]["figures"]] == list(LINES)
    assert len(LINES) == 9
    gap = b["years"][0]["figures"][1]
    assert gap == {"line": "interest_paid", "value": None, "reason": "not_found"}
    assert newest["borrowings"] == "0"  # a proven zero is a figure
    assert newest["total_assets"] == "1000000000.5"
    assert newest["profit_to_ordinary"] == "-45600000"
    assert newest["shares"] == "12345678"


def test_s110_ac4_at_most_the_newest_four_years(town: Town) -> None:
    c = pip(town)
    for n in range(6):
        out = OUT - timedelta(days=365 * n)
        report(town, c, str(500 - n), out, year(date(2025 - n, 12, 31)))
    years = [y["year_end"][:4] for y in book(town, c)["years"]]
    assert years == ["2025", "2024", "2023", "2022"]


def test_s110_ac4_a_report_that_says_none_of_the_nine_is_no_book(town: Town) -> None:
    c = pip(town)
    report(town, c, "500", OUT, year(Y25, *LINES))
    row = shelves(town)[PIP]
    assert (row["state"], row["year"]) == ("refused", None)  # it was looked at
    assert town.client.get(f"{URL}/{c}").status_code == 404


def test_s110_ac4_a_newer_report_with_no_figure_leaves_the_older_ones_day_and_link(
    town: Town,
) -> None:
    c = pip(town)
    report(town, c, "400", A_YEAR_AGO, year(Y24))
    report(town, c, "500", OUT, year(Y25, *LINES))
    row = shelves(town)[PIP]
    assert (row["state"], row["year"], row["newer_refused"]) == ("read", 2024, True)
    b = book(town, c)
    assert [y["year_end"] for y in b["years"]] == [str(Y24)]
    assert (b["published_on"], b["link"]) == ("2025-03-20", NEWSWEB + "400")
    assert b["newer_refused"] is True


def test_s110_ac3_newer_rules_refusing_the_same_report_say_nothing_new(
    town: Town,
) -> None:
    c = pip(town)
    report(town, c, "500", OUT, year(Y25))
    with town.factory() as db:
        first = db.scalars(select(Filing)).one()
        again = Filing(
            company_id=c,
            message_id="500",
            url=first.url,
            published_at=first.published_at,
            outcome="refused",
            reader_version="made-up v2",
            fetched_at=first.fetched_at + timedelta(days=7),
        )
        db.add(again)
        db.commit()
    row = shelves(town)[PIP]
    assert (row["state"], row["year"], row["newer_refused"]) == ("read", 2025, False)
    assert book(town, c)["link"] == NEWSWEB + "500"


# S110-AC6 ---------------------------------------------------------------------------------


def test_s110_ac6_published_day_and_link_are_the_newest_reports(town: Town) -> None:
    c = pip(town)
    report(town, c, "500", datetime(2026, 3, 19, 23, 30, tzinfo=UTC), year(Y25))
    report(town, c, "400", A_YEAR_AGO, year(Y24))
    b = book(town, c)
    assert b["published_on"] == "2026-03-20"  # the day in Oslo
    assert b["link"] == NEWSWEB + "500"


def test_s110_ac6_a_stored_address_outside_newsweb_is_sent_as_none(town: Town) -> None:
    c = pip(town)
    report(town, c, "500", OUT, year(Y25), url="https://evil.example/message/500")
    assert book(town, c)["link"] is None


@pytest.mark.parametrize(
    "bad",
    [
        "",
        "http://newsweb.oslobors.no/message/1",
        "https://newsweb.oslobors.no.evil.example/1",
        "https://evil.example/newsweb.oslobors.no",
        "https://me@newsweb.oslobors.no/1",
        "https://newsweb.oslobors.no@evil.example/1",
        "https://newsweb.oslobors.no\\@evil.example/1",
        "https://newsweb.oslobors.no/\\evil.example",
        "https://newsweb.oslobors.no:8443/1",
        "https://NEWSWEB.oslobors.no/1",
        " https://newsweb.oslobors.no/1",
        "https://newsweb.oslobors.no/1\n",
        "https://newsweb.oslobors.no/a b",
        "https://newsweb.oslobors.no/é",
        "javascript:alert(1)//https://newsweb.oslobors.no/1",
    ],
)
def test_s110_ac6_only_newsweb_links(bad: str) -> None:
    assert newsweb_link(bad) is None
    assert newsweb_link(NEWSWEB + "123?lang=en#top") == NEWSWEB + "123?lang=en#top"


# S110-AC7 ---------------------------------------------------------------------------------


def test_s110_ac7_reads_only(town: Town) -> None:
    c = pip(town)
    follow(town)  # a followed company is not held
    report(town, c, "500", OUT, year(Y25))
    before = town.dump()
    with town.factory() as db, StatementWatcher(db.get_bind()):  # type: ignore[arg-type]
        assert list(shelves(town)) == [PIP]
        book(town, c)
    assert town.dump() == before


def test_s110_ac7_a_company_no_longer_held_is_not_there(town: Town) -> None:
    c = follow(town)
    with town.factory() as db:
        row = db.get(Followed, uuid.UUID(c))
        assert row is not None
        company = row.company_id
    report(town, company, "500", OUT, year(Y25))
    assert shelves(town) == {}
    for other in (company, uuid.uuid4(), "not-an-id", "%00"):
        assert town.client.get(f"{URL}/{other}").status_code == 404


# S110-AC8 ---------------------------------------------------------------------------------


def test_s110_ac8_closed() -> None:
    out = _town(signed=False)
    with out.client:
        for path in (URL, f"{URL}/{uuid.uuid4()}"):
            assert out.client.get(path).status_code == 401
    sample = _town(sample=True)
    with (
        sample.client,
        sample.factory() as db,
        StatementWatcher(db.get_bind(), reads=True),  # type: ignore[arg-type]
    ):
        for path in (URL, f"{URL}/{uuid.uuid4()}"):
            r = sample.client.get(path)
            assert (r.status_code, r.headers["cache-control"]) == (404, "no-store")


def test_s110_ac8_a_failure_is_logged_by_its_type_only(
    town: Town, caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    c = pip(town)
    report(town, c, "500", OUT, year(Y25))

    def broken(*_: object, **__: object) -> None:
        raise RuntimeError(PIP)

    with caplog.at_level(logging.DEBUG):
        shelves(town)
        book(town, c)
        monkeypatch.setattr(library_read, "_held", broken)
        for path in (URL, f"{URL}/{c}"):
            r = town.client.get(path)
            assert (r.status_code, r.json()) == (500, {"error": "failed"})
    said = "\n".join(r.getMessage() for r in caplog.records)
    assert "library list: failed RuntimeError" in said
    assert "library book: failed RuntimeError" in said
    for secret in (PIP, "Pip", "45600000"):
        assert secret not in said
