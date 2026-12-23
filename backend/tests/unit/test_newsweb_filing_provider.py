"""S407-T5: listing yearly reports and downloading their tagged file. A fake Newsweb, made-up issuer PIP.

The answers have the shape Aladdin saw from the live address on 2026-09-26 (see the provider).
"""

from __future__ import annotations

import gzip
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from typing import Any

import httpx
import pytest

from app.providers import newsweb_filing_provider as newsweb
from app.providers.newsweb_filing_provider import (
    Attachment,
    NewswebFilingProvider,
    NewswebFilingUnavailableError,
    ReportFile,
    ReportRefusedError,
    YearlyReport,
    looks_like_annual_report_title,
    parse_attachments,
    parse_report_list,
    pick_tagged_file,
)

SINCE, TODAY = date(2021, 1, 1), date(2026, 9, 26)
Handler = Callable[[httpx.Request], httpx.Response]


def row(message_id: Any, title: str = "PIP - Annual Report 2025", **more: Any) -> dict:
    return {
        "messageId": message_id,
        "title": title,
        "category": [{"id": 1001, "category_en": "ANNUAL FINANCIAL REPORT"}],
        "issuerSign": "PIP",
        "publishedTime": "2026-04-17T07:30:00Z",
        "test": False,
        "numbAttachments": 1,
        **more,
    }


HALF_YEAR = {"category": [{"id": 1002}]}


def listed(*rows: Any) -> dict:
    return {"header": {}, "data": {"messages": list(rows)}}


def message(*names: str, **more: Any) -> dict:
    files = [{"id": i, "name": name} for i, name in enumerate(names, start=1)]
    return {"data": {"message": {"issuerSign": "PIP", "attachments": files, **more}}}


def provider(handler: Handler, **more: Any) -> NewswebFilingProvider:
    client = httpx.Client(transport=httpx.MockTransport(handler))
    return NewswebFilingProvider(pause_seconds=0, client=client, **more)


def ids(payload: Any, category_id: int = 1001) -> list[str]:
    rows = parse_report_list(payload, issuer_sign="PIP", category_id=category_id)
    return [r.message_id for r in rows]


# ---- which reports there are ---------------------------------------------------------------
def test_s407_ac12_only_this_issuers_yearly_reports_with_a_file():
    payload = listed(
        row(10),
        row(11, issuerSign="DEMO"),
        row(12, numbAttachments=0),
        row(13, test=True),
        row(14, **HALF_YEAR),
        row(15, category="1001"),
        "not a row",
        row("16", issuerSign="pip"),
    )
    assert ids(payload) == ["10", "16"]
    assert parse_report_list(listed(row(10)), issuer_sign="PIP", category_id=1001) == [
        YearlyReport(
            "10",
            "https://newsweb.oslobors.no/message/10",
            datetime(2026, 4, 17, 7, 30, tzinfo=UTC),
        )
    ]


def test_s407_ac9_a_yearly_report_filed_as_half_year_counts_by_its_title():
    payload = listed(
        row(20, "PIP - årsrapport 2025", **HALF_YEAR),
        row(21, "PIP - resultat 2. kvartal 2026", **HALF_YEAR),
    )
    assert ids(payload, 1002) == ["20"]
    for title in ("Årsrapport 2023", "Annual Report 2025", "Annual financial report"):
        assert looks_like_annual_report_title(f"PIP - {title}")
    assert not looks_like_annual_report_title("PIP - Half Year Report H1 2026")


def test_s407_ac9_the_list_asks_twice_and_gives_each_report_once():
    asked: list[dict[str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert str(request.url).startswith(newsweb.LIST_URL)
        params = dict(request.url.params)
        asked.append(params)
        rows = [row(5)] if params["category"] == "1001" else [row(5, **HALF_YEAR)]
        return httpx.Response(200, json=listed(*rows))

    found = provider(handler).list_yearly_reports("PIP", since=SINCE, today=TODAY)
    assert [r.message_id for r in found] == ["5"]
    days = {"issuer": "PIP", "fromDate": "2021-01-01", "toDate": "2026-09-26"}
    assert asked == [{**days, "category": "1001"}, {**days, "category": "1002"}]


@pytest.mark.parametrize(
    "payload",
    [
        [],
        {"nope": 1},
        {"data": []},
        {"data": {"messages": {}}},
        listed(row("../../10")),
        listed(row(None)),
        listed(row(True)),
        listed(row("1" * 19)),
        listed(row(10, publishedTime=None)),
        listed(row(10, publishedTime="soon")),
    ],
)
def test_s407_ac12_a_list_of_an_unknown_shape_is_a_failure(payload: Any):
    with pytest.raises(NewswebFilingUnavailableError):
        ids(payload)


# ---- which file ----------------------------------------------------------------------------
def test_s407_ac12_the_package_comes_before_a_bare_page():
    files = parse_attachments(
        message("Report.pdf", "pip.xhtml", "PIP-2025.ZIP"), issuer_sign="PIP"
    )
    assert pick_tagged_file(files) == (Attachment("3", "PIP-2025.ZIP"), True)
    assert pick_tagged_file(files[:2]) == (Attachment("2", "pip.xhtml"), False)


def test_s407_ac12_only_a_pdf_is_refused_and_not_downloaded():
    asked: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        asked.append(request.url.path)
        return httpx.Response(200, json=message("Annual report 2025.pdf"))

    with pytest.raises(ReportRefusedError, match="no tagged file"):
        provider(handler).fetch_report_file("10", issuer_sign="PIP")
    assert asked == ["/v1/newsreader/message"]


def test_s407_ac12_another_issuers_announcement_is_refused():
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path.endswith("/message"), "nothing is downloaded"
        return httpx.Response(200, json=message("a.zip", issuerSign="DEMO"))

    with pytest.raises(ReportRefusedError, match="another issuer") as refusal:
        provider(handler).fetch_report_file("10", issuer_sign="PIP")
    assert "DEMO" not in str(refusal.value)


@pytest.mark.parametrize(
    "payload",
    [
        {"data": {"message": []}},
        {"data": {"message": {"issuerSign": "PIP"}}},
        message("a.zip", issuerSign=None),  # whose is it?
        message("a.zip", issuerSign=" "),
        message(),
        message("a.pdf", attachments=[{"id": 1, "fileName": "a.zip"}]),
        message("a.pdf", attachments=["a.zip"]),
        message("a.pdf", attachments=[{"name": "a.zip"}]),
        {
            "data": {
                "message": {
                    "issuerSign": "PIP",
                    "attachments": [{"id": "1&x=2", "name": "a.zip"}],
                }
            }
        },
    ],
)
def test_s407_ac12_an_announcement_of_an_unknown_shape_is_a_failure(payload: Any):
    with pytest.raises(NewswebFilingUnavailableError):
        parse_attachments(payload, issuer_sign="PIP")


# ---- the download --------------------------------------------------------------------------
class Endless(httpx.SyncByteStream):
    """A file with no end that counts what was taken from it."""

    taken = 0

    def __iter__(self) -> Iterator[bytes]:
        while True:
            self.taken += 1_000
            yield b"x" * 1_000


def with_file(answer: Callable[[], httpx.Response], name: str = "a.zip") -> Handler:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/message"):
            return httpx.Response(200, json=message("Report.pdf", name))
        assert dict(request.url.params) == {"messageId": "10", "attachmentId": "2"}
        return answer()

    return handler


@pytest.mark.parametrize(("name", "packed"), [("a.zip", True), ("a.xhtml", False)])
def test_s407_ac12_the_tagged_file_is_downloaded(name: str, packed: bool):
    handler = with_file(lambda: httpx.Response(200, content=b"bytes"), name)
    got = provider(handler).fetch_report_file("10", issuer_sign="PIP")
    assert got == ReportFile(b"bytes", packed)


def test_s407_ac12_a_download_past_the_limit_is_stopped_on_the_way():
    assert newsweb.MAX_FILE_BYTES == 150 * 1024 * 1024
    endless = Endless()
    handler = with_file(lambda: httpx.Response(200, stream=endless))
    with pytest.raises(ReportRefusedError, match="too big"):
        provider(handler, max_file_bytes=200_000).fetch_report_file(
            "10", issuer_sign="PIP"
        )
    assert endless.taken < 400_000


def test_s407_ac12_a_file_of_exactly_the_limit_is_taken():
    handler = with_file(lambda: httpx.Response(200, content=b"x" * 100))
    source = provider(handler, max_file_bytes=100)
    assert len(source.fetch_report_file("10", issuer_sign="PIP").content) == 100
    with pytest.raises(ReportRefusedError):
        provider(handler, max_file_bytes=99).fetch_report_file("10", issuer_sign="PIP")


PACKED = gzip.compress(b"x" * 1_000_000)


@pytest.mark.parametrize(
    "answer",
    [
        httpx.Response(500),
        httpx.Response(302, headers={"Location": "https://example.invalid/x"}),
        httpx.Response(200, headers={"Content-Encoding": "gzip"}, content=PACKED),
    ],
    ids=["server error", "a redirect is not followed", "a packed answer"],
)
def test_s407_ac12_an_odd_answer_is_a_failure(answer: httpx.Response):
    client = httpx.Client(
        transport=httpx.MockTransport(with_file(lambda: answer)), follow_redirects=True
    )
    with pytest.raises(NewswebFilingUnavailableError):
        NewswebFilingProvider(pause_seconds=0, client=client).fetch_report_file(
            "10", issuer_sign="PIP"
        )


def test_s407_ac12_no_answer_is_a_failure_whose_message_names_nothing():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError(f"cannot reach {request.url}")

    with pytest.raises(NewswebFilingUnavailableError) as failure:
        provider(handler).list_yearly_reports("PIP", since=SINCE, today=TODAY)
    assert str(failure.value) == "Newsweb request failed: ConnectError"


@pytest.mark.parametrize(
    "answer",
    [
        lambda: httpx.Response(200, content=b"<html>"),
        lambda: httpx.Response(200, content=b"[" * 200_000),
        lambda: httpx.Response(200, stream=Endless()),
    ],
    ids=["not JSON", "nested without end", "endless"],
)
def test_s407_ac12_an_answer_that_is_not_a_list_is_a_failure(
    answer: Callable[[], httpx.Response],
):
    with pytest.raises(NewswebFilingUnavailableError):
        provider(lambda _: answer()).list_yearly_reports(
            "PIP", since=SINCE, today=TODAY
        )


def test_s407_ac12_the_sign_may_be_in_any_case():
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/list"):
            assert request.url.params["issuer"] == "PIP"
            return httpx.Response(200, json=listed(row(10)))
        return with_file(lambda: httpx.Response(200, content=b"x"))(request)

    source = provider(handler)
    assert source.list_yearly_reports(" pip", since=SINCE, today=TODAY)
    assert source.fetch_report_file("10", issuer_sign="pip ").content == b"x"


def test_s407_ac12_a_download_that_trickles_is_given_up():
    now = iter(range(0, 10_000, 100))
    handler = with_file(lambda: httpx.Response(200, stream=Endless()))
    source = provider(handler, clock=lambda: float(next(now)))
    with pytest.raises(NewswebFilingUnavailableError, match="slow"):
        source.fetch_report_file("10", issuer_sign="PIP")


def test_s407_ac12_requests_are_two_seconds_apart():
    pauses: list[float] = []
    client = httpx.Client(
        transport=httpx.MockTransport(
            with_file(lambda: httpx.Response(200, content=b"x"))
        )
    )
    source = NewswebFilingProvider(client=client, sleep=pauses.append)
    source.fetch_report_file("10", issuer_sign="PIP")
    assert pauses == [2.0], "one pause between two requests, none before the first"
    source.fetch_report_file("10", issuer_sign="PIP")
    assert pauses == [2.0] * 3


@pytest.mark.parametrize("sent", [b"", b"\n<html>Back soon</html>"])
def test_s407_ac10_a_notice_in_place_of_the_file_is_a_failure(sent: bytes):
    handler = with_file(lambda: httpx.Response(200, content=sent))
    with pytest.raises(NewswebFilingUnavailableError, match="did not send the file"):
        provider(handler).fetch_report_file("10", issuer_sign="PIP")
