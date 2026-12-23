"""`/api/market`: the companies the owner follows (S109-T1, plan "API contracts").

Reads and the stop are here; no call goes out. A price older than S501's limit, or dated after today in Oslo, is
fog with its reason, as in the world answer. One log line per write: the outcome, never a name or a symbol
(S109-AC12). A failure is caught here and logged by its type only.
"""

from __future__ import annotations

import logging
import uuid
from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from starlette.responses import JSONResponse, Response

from app.auth.gate import NO_STORE, require_owner
from app.engine.tables.mood_v1 import PRICE_AGE_LIMIT_DAYS
from app.facts.market.oslo_clock import oslo_time
from app.facts.market.yahoo_symbol import market
from app.models.world_facts import PricePoint
from app.records.followed import FollowedRow, read_followed, stop_following
from app.schemas.market_v1 import FollowedV1, MarketError, MarketRefusedV1, MarketV1
from app.schemas.world_v1 import MoneyFact
from app.world.build import FUTURE_PRICE
from app.world.sample_guard import REFUSED

log = logging.getLogger(__name__)
router = APIRouter()

SAMPLE = "No marketplace in sample mode"
SOURCE = "stored facts: price"

_READ: dict[int | str, dict[str, Any]] = {404: {"description": SAMPLE}}
_STOP: dict[int | str, dict[str, Any]] = {
    400: {"model": MarketRefusedV1, "description": "No confirm=true"},
    404: {"model": MarketRefusedV1, "description": "No such follow"},
}


def price_fact(point: PricePoint | None, today: date) -> MoneyFact:
    """The newest stored close, or fog and why. Never 0, never an old price shown as today's."""
    if point is None:
        return MoneyFact(amount=None, reason="no price stored")
    if point.as_of > today:
        return MoneyFact(amount=None, reason=FUTURE_PRICE)
    if (today - point.as_of).days > PRICE_AGE_LIMIT_DAYS:
        return MoneyFact(
            amount=None, reason=f"price is older than {PRICE_AGE_LIMIT_DAYS} days"
        )
    whole, _, cents = format(point.value, "f").partition(".")
    cents = cents.rstrip("0")
    return MoneyFact(
        amount=f"{whole}.{cents}" if cents else whole,
        currency=point.currency,
        source=SOURCE,
        as_of=point.as_of,
    )


def _item(row: FollowedRow, today: date) -> FollowedV1:
    return FollowedV1(
        id=str(row.follow.id),
        name=row.company.name,
        symbol=row.company.price_symbol,
        market=market(row.company.exchange),
        price=price_fact(row.price, today),
        held=row.held,
    )


def _refuse(status: int, error: MarketError) -> JSONResponse:
    log.info("market stop: %s", error)
    return JSONResponse(
        MarketRefusedV1(error=error).model_dump(), status_code=status, headers=NO_STORE
    )


def _failed(doing: str, exc: Exception) -> JSONResponse:
    log.error("market %s: failed %s", doing, type(exc).__name__)
    return JSONResponse({"error": "failed"}, status_code=500, headers=NO_STORE)


def _sample_mode(request: Request) -> bool:
    cfg = getattr(request.app.state, "cfg", None)
    return bool(cfg is not None and cfg.sample_mode)


def _uuid(text: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(text)
    except ValueError:
        return None


@router.get("/api/market", response_model=MarketV1, responses=_READ)
def get_market(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if _sample_mode(request):  # before any session opens, so no table is read
        return JSONResponse({"detail": SAMPLE}, status_code=404, headers=NO_STORE)
    try:
        today = oslo_time(request.app.state.clock()).date()
        with request.app.state.db_factory() as session:
            body = MarketV1(followed=[_item(r, today) for r in read_followed(session)])
        return JSONResponse(body.model_dump(mode="json"), headers=NO_STORE)
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("read", exc)


def _stop(session: Session, follow_id: str) -> Response:
    key = _uuid(follow_id)
    if key is None or not stop_following(session, key):
        return _refuse(404, "not_found")
    session.commit()
    log.info("market stop: stopped")
    return Response(status_code=204, headers=NO_STORE)


@router.delete(
    "/api/market/followed/{follow_id}",
    status_code=204,
    response_class=Response,
    responses=_STOP,
)
def delete_followed(
    request: Request,
    follow_id: str,
    confirm: str | None = None,
    _: str = Depends(require_owner),
) -> Response:
    # S402's write guard already answers 403 in front of this; the route refuses on its own too.
    if _sample_mode(request):
        return JSONResponse(REFUSED, status_code=403, headers=NO_STORE)
    if confirm != "true":
        return _refuse(400, "confirm_needed")
    try:
        with request.app.state.db_factory() as session:  # no commit: rolls back
            return _stop(session, follow_id)
    except Exception as exc:  # noqa: BLE001  type only
        return _failed("stop", exc)
