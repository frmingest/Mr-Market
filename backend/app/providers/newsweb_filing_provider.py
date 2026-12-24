"""Yearly reports from Oslo Newsweb: which ones there are, and their tagged file (S407 plan, decisions 11, 12).

Provenance: Aladdin's provider of the same name. Its half-year and PDF paths, which gave text and no
figures, are gone, and so is its habit of holding a whole answer in memory before looking at the size.

Three keyless addresses, seen in the public site's own traffic by Aladdin on 2026-09-26. They are not
documented, so every answer is outside data: anything unexpected raises, nothing is guessed.

    GET /v1/newsreader/list?issuer=<sign>&category=1001&fromDate=&toDate=
        -> {"data": {"messages": [...]}}, one row per announcement. 1001 is Oslo's own id for a
        yearly report, 1002 for a half-year report.
    GET /v1/newsreader/message?messageId=<id>
        -> {"data": {"message": {..., "attachments": [{"id", "name"}, ...]}}}
    GET /v1/newsreader/attachment?messageId=<id>&attachmentId=<id>
        -> the file itself.

Two ways to fail. `NewswebFilingUnavailableError`: Newsweb did not answer as expected, try again another
day. `ReportRefusedError`: it answered, and this report will not do. No message quotes an answer or a name.
"""

from __future__ import annotations

import json
import re
import time
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime
from typing import Any

import httpx

from app.engine.tables.filings_v1 import MAX_FILE_BYTES
from app.providers.base import ResearchUnavailableError

_BASE = "https://api3.oslo.oslobors.no/v1/newsreader"
LIST_URL = f"{_BASE}/list"
MESSAGE_URL = f"{_BASE}/message"
ATTACHMENT_URL = f"{_BASE}/attachment"
MESSAGE_PAGE_URL = "https://newsweb.oslobors.no/message/{message_id}"

ANNUAL_REPORT_CATEGORY_ID = 1001  # ÅRSRAPPORT
INTERIM_REPORT_CATEGORY_ID = 1002  # HALVÅRSRAPPORT

MAX_JSON_BYTES = 5 * 1024 * 1024
PAUSE_SECONDS = 2.0  # between two requests: a light touch on an undocumented site
MAX_SECONDS = 300.0  # for one answer; the client's own limit is for each read
_CHUNK_BYTES = 64 * 1024
_REPORT_EXTENSIONS = (".xhtml", ".html", ".htm")
_ID = re.compile(r"[0-9]{1,18}", re.ASCII)

# Some issuers file their yearly report as a half-year one, so the title decides.
_ANNUAL_TITLE = re.compile(
    r"\b(?:årsrapport|arsrapport|årsberetning|annual\s+(?:financial\s+)?report"
    r"|annual\s+and\s+sustainability\s+report)\b",
    re.IGNORECASE,
)


class NewswebFilingUnavailableError(ResearchUnavailableError):
    """Newsweb could not be reached, or its answer has a shape this reader does not know."""


class ReportRefusedError(Exception):
    """The announcement has no file this reader accepts. Asking again gives the same."""


@dataclass(frozen=True)
class YearlyReport:
    message_id: str
    url: str
    published_at: datetime


@dataclass(frozen=True)
class Attachment:
    attachment_id: str
    name: str


@dataclass(frozen=True)
class ReportFile:
    content: bytes
    packed: bool  # a zip package, not the report itself


def looks_like_annual_report_title(title: str) -> bool:
    return bool(_ANNUAL_TITLE.search(title))


def _id(value: Any) -> str:
    """A number, or digits. Anything else would end up in an address."""
    text = str(value) if isinstance(value, int | str) else ""
    if _ID.fullmatch(text) is None:
        raise NewswebFilingUnavailableError("Newsweb sent an id that is not a number")
    return text


def _data(payload: Any) -> dict[str, Any]:
    data = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(data, dict):
        raise NewswebFilingUnavailableError("Newsweb's answer has no 'data'")
    return data


def _published(value: Any) -> datetime:
    try:
        parsed = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        raise NewswebFilingUnavailableError(
            "Newsweb sent an announcement without a readable time"
        ) from None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)


def _has_category(message: dict[str, Any], category_id: int) -> bool:
    categories = message.get("category")
    return isinstance(categories, list) and any(
        isinstance(c, dict) and c.get("id") == category_id for c in categories
    )


def parse_report_list(
    payload: Any, *, issuer_sign: str, category_id: int
) -> list[YearlyReport]:
    """This issuer's yearly reports among the rows of one category, those with an attachment."""
    messages = _data(payload).get("messages")
    if not isinstance(messages, list):
        raise NewswebFilingUnavailableError("Newsweb's answer has no 'messages'")
    found: list[YearlyReport] = []
    for message in messages:
        if not isinstance(message, dict) or message.get("test"):
            continue
        if str(message.get("issuerSign", "")).upper() != issuer_sign:
            continue
        if not _has_category(message, category_id) or not message.get(
            "numbAttachments"
        ):
            continue
        title = str(message.get("title") or "")
        if category_id != ANNUAL_REPORT_CATEGORY_ID and not (
            looks_like_annual_report_title(title)
        ):
            continue
        message_id = _id(message.get("messageId") or message.get("id"))
        found.append(
            YearlyReport(
                message_id=message_id,
                url=MESSAGE_PAGE_URL.format(message_id=message_id),
                published_at=_published(message.get("publishedTime")),
            )
        )
    return found


def parse_attachments(payload: Any, *, issuer_sign: str) -> list[Attachment]:
    """An announcement's attachments. Refused when it is another issuer's."""
    message = _data(payload).get("message")
    attachments = message.get("attachments") if isinstance(message, dict) else None
    if not isinstance(message, dict) or not isinstance(attachments, list):
        raise NewswebFilingUnavailableError("Newsweb's answer has no 'attachments'")
    sign = message.get("issuerSign")
    if not isinstance(sign, str) or not sign.strip():
        raise NewswebFilingUnavailableError("Newsweb did not say whose report it is")
    if sign.strip().upper() != issuer_sign:
        raise ReportRefusedError("the announcement is another issuer's")
    found: list[Attachment] = []
    for item in attachments:
        name = item.get("name") if isinstance(item, dict) else None
        if not isinstance(name, str):
            # Skipping it would end in "no tagged file", a refusal that lasts.
            raise NewswebFilingUnavailableError("Newsweb sent an odd attachment")
        found.append(Attachment(_id(item.get("id")), name.strip()))
    if not found:  # the list said there was one
        raise NewswebFilingUnavailableError("Newsweb sent no attachment")
    return found


def pick_tagged_file(attachments: list[Attachment]) -> tuple[Attachment, bool]:
    """(the file with the tagged figures, is it a package). Most ship as a zip; a PDF has no tags."""
    for endings in ((".zip",), _REPORT_EXTENSIONS):
        for attachment in attachments:
            if attachment.name.lower().endswith(endings):
                return attachment, endings == (".zip",)
    raise ReportRefusedError("the announcement has no tagged file")


class NewswebFilingProvider:
    name = "Oslo Børs Newsweb"

    def __init__(
        self,
        *,
        timeout_seconds: float = 30.0,
        max_file_bytes: int = MAX_FILE_BYTES,
        client: httpx.Client | None = None,
        clock: Callable[[], float] = time.monotonic,
        pause_seconds: float = PAUSE_SECONDS,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._timeout = timeout_seconds
        self._max_file_bytes = max_file_bytes
        self._client = client
        self._clock = clock
        self._pause = pause_seconds
        self._sleep = sleep
        self._asked = False

    def _wait(self) -> None:
        """A pause before every request but the first, failed ones included."""
        if self._asked:
            self._sleep(self._pause)
        self._asked = True

    def _read(
        self,
        client: httpx.Client,
        url: str,
        params: Mapping[str, str],
        limit: int,
    ) -> bytes | None:
        """The answer's bytes, or None as soon as they pass `limit`. A redirect is not followed."""
        content = bytearray()
        end = self._clock() + MAX_SECONDS
        with client.stream(
            "GET",
            url,
            params=params,
            headers={"Accept-Encoding": "identity"},
            follow_redirects=False,
        ) as response:
            if response.status_code != 200:
                raise NewswebFilingUnavailableError(
                    f"Newsweb returned HTTP {response.status_code}"
                )
            if response.headers.get("Content-Encoding", "identity") != "identity":
                # Unpacking while downloading would let a small answer fill the memory.
                raise NewswebFilingUnavailableError("Newsweb sent a packed answer")
            for chunk in response.iter_bytes(_CHUNK_BYTES):
                content += chunk
                if len(content) > limit:
                    return None
                if self._clock() > end:
                    raise NewswebFilingUnavailableError("Newsweb is too slow")
        return bytes(content)

    def _get(self, url: str, params: Mapping[str, str], limit: int) -> bytes | None:
        self._wait()
        try:
            if self._client is not None:
                return self._read(self._client, url, params, limit)
            with httpx.Client(timeout=self._timeout) as client:
                return self._read(client, url, params, limit)
        except httpx.HTTPError as exc:
            raise NewswebFilingUnavailableError(
                f"Newsweb request failed: {type(exc).__name__}"
            ) from None

    def _get_json(self, url: str, params: Mapping[str, str]) -> Any:
        content = self._get(url, params, MAX_JSON_BYTES)
        if content is None:
            raise NewswebFilingUnavailableError("Newsweb's answer is too long")
        try:
            return json.loads(content)
        except (ValueError, RecursionError):
            raise NewswebFilingUnavailableError("Newsweb returned non-JSON") from None

    def list_yearly_reports(
        self, issuer_sign: str, *, since: date, today: date
    ) -> list[YearlyReport]:
        """Every yearly report published in these days, each once, in no promised order. Two requests."""
        issuer_sign = issuer_sign.strip().upper()
        found: dict[str, YearlyReport] = {}
        for category_id in (ANNUAL_REPORT_CATEGORY_ID, INTERIM_REPORT_CATEGORY_ID):
            payload = self._get_json(
                LIST_URL,
                {
                    "issuer": issuer_sign,
                    "category": str(category_id),
                    "fromDate": since.isoformat(),
                    "toDate": today.isoformat(),
                },
            )
            for report in parse_report_list(
                payload, issuer_sign=issuer_sign, category_id=category_id
            ):
                found.setdefault(report.message_id, report)
        return list(found.values())

    def fetch_report_file(self, message_id: str, *, issuer_sign: str) -> ReportFile:
        """The tagged file of one announcement. Two requests, or one when there is nothing to download."""
        attachments = parse_attachments(
            self._get_json(MESSAGE_URL, {"messageId": message_id}),
            issuer_sign=issuer_sign.strip().upper(),
        )
        chosen, packed = pick_tagged_file(attachments)
        content = self._get(
            ATTACHMENT_URL,
            {"messageId": message_id, "attachmentId": chosen.attachment_id},
            self._max_file_bytes,
        )
        if content is None:
            raise ReportRefusedError("the file is too big")
        if not content or (packed and content.lstrip()[:1] == b"<"):
            # A notice about the site, say. Refusing the report for it would last.
            raise NewswebFilingUnavailableError("Newsweb did not send the file")
        return ReportFile(content, packed)
