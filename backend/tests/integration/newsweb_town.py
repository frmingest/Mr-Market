"""S407-T6 test helpers: a fake Newsweb holding made-up reports, and holdings to ask about (D-009).

The answers have the shape Aladdin saw from the live address on 2026-09-26. Every request is recorded.
"""

from __future__ import annotations

import io
import zipfile
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from decimal import Decimal

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.jobs import reports_weekly
from app.models.prices import JobRun
from app.models.world_facts import Company
from app.providers.base import SplitEvent
from app.providers.newsweb_filing_provider import NewswebFilingProvider
from app.providers.yfinance_business import Lookup
from app.records.imports.positions import HeldRow, store_holdings
from app.world.build import build_world
from app.world.sources import RealSource
from tests.integration.price_job_helpers import REAL, Mode
from tests.ix_report import context, num, report

SATURDAY = datetime(2026, 5, 2, 6, tzinfo=UTC)
SUNDAY = datetime(2026, 5, 3, 6, tzinfo=UTC)

PIP = HeldRow("PIP", "Pip's Lemonade", Decimal(7319), "NOK", exchange="XOSL")
DEMO1 = HeldRow("DEMO1", "Made Up One", Decimal(2), "NOK", exchange="XOSL")
DEMO2 = HeldRow("DEMO2", "Made Up Two", Decimal(3), "NOK", exchange="XOSL")
AMERICAN = HeldRow("DEMO-3", "Made Up Three", Decimal(4), "USD", exchange="XNYS")
NO_SYMBOL = HeldRow("DEMO-4", "Made Up Four", Decimal(5), "NOK")


def tagged_year(year: int, *, profit: int = 70, leave_out: str = "") -> list[str]:
    """S407-AC2's figures for one year, NOK million: a balance sheet of 1,000 that adds up."""
    closing = {
        "Assets": 1000,
        "CashAndCashEquivalents": 50,
        "EquityAttributableToOwnersOfParent": 600,
        "Equity": 600,
        "LongtermBorrowings": 200,
        "NoncurrentLiabilities": 200,
        "CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings": 30,
        "TradeAndOtherCurrentPayables": 170,
        "CurrentLiabilities": 200,
    }
    flows = {
        "ProfitLossFromOperatingActivities": profit,
        "DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss": 30,
        "InterestExpense": 10,
        "ProfitLossBeforeTax": 60,
        "ProfitLoss": 50,
    }
    return [
        num(f"ifrs-full:{name}", f"{value:,}", ctx=f"{kind}{year}")
        for kind, figures in (("e", closing), ("y", flows))
        for name, value in figures.items()
        if not (leave_out and name.startswith(leave_out))
    ]


def page(*years: int, more: str = "", **figures: int | str) -> bytes:
    """A yearly report for these years, the newest first; `figures` change the newest year only."""
    contexts = "".join(
        context(f"y{y}", f"{y}-01-01/{y}-12-31") + context(f"e{y}", f"{y}-12-31")
        for y in years
    )
    body = [*tagged_year(years[0], **figures)]  # type: ignore[arg-type]
    for year in years[1:]:
        body += tagged_year(year)
    return report(*body, more, contexts=contexts)


def packed(content: bytes, name: str = "reports/pip-2025.xhtml") -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(name, content)
    return out.getvalue()


@dataclass
class Listed:
    message_id: int
    sign: str
    published: date
    file: bytes
    name: str = "pip-2025.zip"
    title: str = "Annual report"
    category: int = 1001
    says_sign: str | None = None  # the announcement's own issuer, when not `sign`


@dataclass
class Newsweb:
    reports: list[Listed] = field(default_factory=list)
    down_for: set[str] = field(default_factory=set)  # issuer signs it fails for
    broken: set[int] = field(default_factory=set)  # announcements it fails for
    asked: list[httpx.Request] = field(default_factory=list)

    def signs(self) -> set[str]:
        return {r.url.params["issuer"] for r in self.asked if "issuer" in r.url.params}

    def downloads(self) -> list[int]:
        return [
            int(r.url.params["messageId"])
            for r in self.asked
            if r.url.path.endswith("/attachment")
        ]

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.asked.append(request)
        params = request.url.params
        assert request.url.host == "api3.oslo.oslobors.no"
        if request.url.path.endswith("/list"):
            if params["issuer"] in self.down_for:
                raise httpx.ConnectError(f"no answer from {request.url}")
            return httpx.Response(200, json=self._list(params))
        one = next(r for r in self.reports if r.message_id == int(params["messageId"]))
        if one.message_id in self.broken:
            return httpx.Response(503)
        if request.url.path.endswith("/message"):
            told = {
                "issuerSign": one.says_sign or one.sign,
                "attachments": [
                    {"id": 1, "name": "Report.pdf"},
                    {"id": 2, "name": one.name},
                ],
            }
            return httpx.Response(200, json={"data": {"message": told}})
        assert params["attachmentId"] == "2"
        return httpx.Response(200, content=one.file)

    def _list(self, params: httpx.QueryParams) -> dict[str, object]:
        rows = [
            {
                "messageId": r.message_id,
                "title": r.title,
                "category": [{"id": r.category}],
                "issuerSign": r.sign,
                "publishedTime": f"{r.published}T07:30:00Z",
                "test": False,
                "numbAttachments": 2,
            }
            for r in self.reports
            if r.sign == params["issuer"]
            and str(r.category) == params["category"]
            and params["fromDate"] <= str(r.published) <= params["toDate"]
        ]
        return {"data": {"messages": rows}}


def hold(
    factory: sessionmaker[Session], *rows: HeldRow, funds: tuple[str, ...] = ()
) -> None:
    with factory() as s:
        store_holdings(s, list(rows), None, "0" * 64, datetime.now(UTC))
        for company in s.scalars(select(Company).where(Company.ticker.in_(funds))):
            company.instrument_type = "equity_fund"
        s.commit()


class Splits:
    """A fake split source: no split unless told, every symbol asked for recorded."""

    def __init__(self, **by_symbol: list[SplitEvent]) -> None:
        self.by_symbol = by_symbol
        self.asked: list[str] = []
        self.error: Exception | None = None

    def __call__(self, symbol: str) -> list[SplitEvent]:
        self.asked.append(symbol)
        if self.error is not None:
            raise self.error
        return self.by_symbol.get(symbol.removesuffix(".OL"), [])


def run(
    factory: Callable[[], Session] | None,
    newsweb: Newsweb,
    now: datetime = SATURDAY,
    cfg: Mode = REAL,
    splits: Splits | None = None,
    lookup: Lookup | None = None,
) -> int:
    client = httpx.Client(transport=httpx.MockTransport(newsweb))
    return reports_weekly.run(
        factory,
        now,
        cfg,
        lambda: NewswebFilingProvider(client=client, pause_seconds=0),
        lambda: splits or Splits(),
        lambda: lookup or (lambda _symbol: None),  # never Yahoo
    )


def job_rows(factory: sessionmaker[Session]) -> list[JobRun]:
    with factory() as s:
        return list(s.scalars(select(JobRun).order_by(JobRun.day)))


def wall(factory: sessionmaker[Session], name: str, day: date = date(2026, 5, 4)):
    with factory() as s:
        world = build_world(RealSource(s, today=lambda: day).inputs())
    return next(t.wall for t in world.towers if t.name == name)
