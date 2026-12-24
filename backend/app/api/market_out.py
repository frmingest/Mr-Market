"""`POST /api/market/search` and `POST /api/market/followed`: the two presses that call out (S109-T2, S405-AC17).

Search sends the typed words, follow sends one symbol, both to the price source; nothing else goes. A follow names a
symbol only: its name and market come from the session's last search, so nothing the browser made up is stored. No
session is open while the source is asked. Log lines hold the outcome or the error's type, never the typed
text, a name or a symbol (S109-AC12).
"""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from app.api.market import failed, refuse, sample_mode, shown
from app.auth.gate import NO_STORE, require_owner
from app.facts.market.close_batch import Close, Empty, Failed, Refused
from app.facts.market.company_search import clean_text, pick_listings
from app.facts.market.isin_symbol import clean_symbol
from app.facts.market.oslo_clock import oslo_time
from app.records.followed import read_followed, store_follow, why_not
from app.records.last_search import LastSearch
from app.records.my_data.limit_rule import Slots
from app.records.my_data.store import take_lock
from app.schemas.market_v1 import (
    FindV1,
    FollowedV1,
    FollowV1,
    ListingsV1,
    ListingV1,
    MarketRefusedV1,
)
from app.world.sample_guard import REFUSED

log = logging.getLogger(__name__)

MAX_BYTES = 1_024
CONTENT_TYPE = "application/json"
PRESSES = 20  # of Find, and as many of Follow
PRESS_WINDOW = timedelta(minutes=10)


def _said(description: str) -> dict[str, Any]:
    return {"model": MarketRefusedV1, "description": description}


def _body(model: type[FindV1 | FollowV1]) -> dict[str, Any]:
    """The body is read by hand (capped, never echoed), so its shape is named for the contract here."""
    return {
        "requestBody": {
            "required": True,
            "content": {CONTENT_TYPE: {"schema": model.model_json_schema()}},
        }
    }


_SEARCH: dict[int | str, dict[str, Any]] = {
    413: _said("Over 1 KB"),
    422: _said("Not valid, or under 2 or over 40 characters"),
    429: _said("Over 20 searches in ten minutes"),
    502: _said("The source did not answer"),
}
_FOLLOW: dict[int | str, dict[str, Any]] = {
    409: _said("Held, followed already, twelve followed, or not in the last search"),
    413: _said("Over 1 KB"),
    422: _said("Not valid, or the source gave no usable price"),
    429: _said("Over 20 follows in ten minutes"),
    502: _said("The source did not answer"),
}


def _answer(status: int, body: Any) -> JSONResponse:
    return JSONResponse(
        body.model_dump(mode="json"), status_code=status, headers=NO_STORE
    )


async def _one_text(request: Request, act: str, field: str) -> str | JSONResponse:
    """The body's one text field, or the refusal. Nothing past the cap is read."""
    if sample_mode(request):  # S402's write guard already answers this in front
        return JSONResponse(REFUSED, status_code=403, headers=NO_STORE)
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind != CONTENT_TYPE:
        return refuse(act, 422, "not_valid")
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > MAX_BYTES:
            return refuse(act, 413, "too_big")
    try:
        body = json.loads(bytes(data))
    except (ValueError, RecursionError):
        return refuse(act, 422, "not_valid")
    if not isinstance(body, dict) or set(body) != {field}:
        return refuse(act, 422, "not_valid")
    text = body[field]
    return text if isinstance(text, str) else refuse(act, 422, "not_valid")


def _find(
    text: str, session_id: str, now: datetime, slots: Slots, last: LastSearch
) -> JSONResponse:
    cleaned = clean_text(text)
    if cleaned is None:
        return refuse("search", 422, "length")
    if not slots.take(now):
        return refuse("search", 429, "wait")
    from app.providers import yfinance_search  # only when a press needs it

    rows = yfinance_search.search_companies(cleaned)
    if isinstance(rows, Failed):
        log.warning("market search: no_answer %s", rows.error_type)
        return refuse("search", 502, "no_answer")
    listings = pick_listings(rows)
    last.keep(session_id, listings, now)
    log.info("market search: found=%d", len(listings))
    return _answer(
        200,
        ListingsV1(
            listings=[
                ListingV1(name=x.name, symbol=x.symbol, market=x.market)
                for x in listings
            ]
        ),
    )


def _latest_close(symbol: str, now: datetime) -> tuple[object, str]:
    """What the source says of one symbol, and the source's name."""
    from app.providers import (
        yfinance_search,  # noqa: F401  importing it mutes the vendor's log
    )
    from app.providers.yfinance_provider import (
        YFinanceMarketDataProvider,
        failures_shown,
    )

    source = YFinanceMarketDataProvider()
    with failures_shown():
        return source.latest_closes([symbol], now).get(symbol, Empty()), source.name


def _follow(
    raw: str,
    session_id: str,
    now: datetime,
    factory: Callable[[], Session],
    slots: Slots,
    last: LastSearch,
) -> JSONResponse:
    symbol = clean_symbol(raw)
    if symbol is None:
        return refuse("follow", 409, "search_again")
    with factory() as session:
        no = why_not(session, symbol)
    if no is not None:
        return refuse("follow", 409, no)
    listing = last.find(session_id, symbol, now)
    if listing is None:
        return refuse("follow", 409, "search_again")
    if not slots.take(now):
        return refuse("follow", 429, "wait")
    close, source = _latest_close(symbol, now)
    if isinstance(close, Failed):
        log.warning("market follow: no_answer %s", close.error_type)
        return refuse("follow", 502, "no_answer")
    if isinstance(close, (Empty, Refused)) or not isinstance(close, Close):
        return refuse("follow", 422, "no_price")
    with factory() as session:  # closing without commit rolls back
        take_lock(session)  # never beside an upload, a full delete or a second press
        no = why_not(session, symbol)
        if no is not None:
            return refuse("follow", 409, no)
        follow_id = store_follow(session, listing, close, source=source, now=now)
        if follow_id is None:
            return refuse("follow", 422, "no_price")
        row = next(r for r in read_followed(session) if r.follow.id == follow_id)
        body = shown(row, oslo_time(now).date())
        session.commit()
    log.info("market follow: stored")
    return _answer(201, body)


def build_router() -> APIRouter:
    """One app's routes, with its own search limit and last listings in memory (plan decisions 6 and 7)."""
    router = APIRouter()
    searches = Slots(PRESSES, PRESS_WINDOW)
    follows = Slots(PRESSES, PRESS_WINDOW)
    last = LastSearch()

    @router.post(
        "/api/market/search",
        response_model=ListingsV1,
        responses=_SEARCH,
        openapi_extra=_body(FindV1),
    )
    async def search(
        request: Request, session_id: str = Depends(require_owner)
    ) -> JSONResponse:
        text = await _one_text(request, "search", "text")
        if isinstance(text, JSONResponse):
            return text

        def run() -> JSONResponse:
            try:
                now = request.app.state.clock()
                return _find(text, session_id, now, searches, last)
            except Exception as exc:  # noqa: BLE001  type only
                return failed("search", exc)

        return await run_in_threadpool(run)

    @router.post(
        "/api/market/followed",
        response_model=FollowedV1,
        status_code=201,
        responses=_FOLLOW,
        openapi_extra=_body(FollowV1),
    )
    async def follow(
        request: Request, session_id: str = Depends(require_owner)
    ) -> JSONResponse:
        symbol = await _one_text(request, "follow", "symbol")
        if isinstance(symbol, JSONResponse):
            return symbol

        def run() -> JSONResponse:
            try:
                state = request.app.state
                return _follow(
                    symbol, session_id, state.clock(), state.db_factory, follows, last
                )
            except Exception as exc:  # noqa: BLE001  type only
                return failed("follow", exc)

        return await run_in_threadpool(run)

    return router
