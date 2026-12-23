"""`/api/market`: the companies the owner follows (S109-T1, plan "API contracts").

Reads and the stop are here; no call goes out (`market_out.py` has the two presses that do). A price older than S501's limit, or dated after today in Oslo, is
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
from app.engine.tables.mood_v1 import MOOD_RULES_VERSION
from app.facts.market.oslo_clock import oslo_time
from app.facts.market.yahoo_symbol import market
from app.records.followed import FollowedRow, read_followed, stop_following
from app.schemas.market_v1 import FollowedV1, MarketError, MarketRefusedV1, MarketV1
from app.world.market_price import StoredClose, price_fact
from app.world.sample_guard import REFUSED

log = logging.getLogger(__name__)
router = APIRouter()

SAMPLE = "No marketplace in sample mode"

_READ: dict[int | str, dict[str, Any]] = {404: {"description": SAMPLE}}
_STOP: dict[int | str, dict[str, Any]] = {
    400: {"model": MarketRefusedV1, "description": "No confirm=true"},
    404: {"model": MarketRefusedV1, "description": "No such follow"},
}


def shown(row: FollowedRow, today: date) -> FollowedV1:
    p = row.price
    return FollowedV1(
        id=str(row.follow.id),
        name=row.company.name,
        symbol=row.company.price_symbol,
        market=market(row.company.exchange),
        price=price_fact(
            None if p is None else StoredClose(p.value, p.currency, p.as_of), today
        ),
        held=row.held,
    )


def refuse(act: str, status: int, error: MarketError) -> JSONResponse:
    log.info("market %s: %s", act, error)
    return JSONResponse(
        MarketRefusedV1(error=error).model_dump(), status_code=status, headers=NO_STORE
    )


def failed(doing: str, exc: Exception) -> JSONResponse:
    log.error("market %s: failed %s", doing, type(exc).__name__)
    return JSONResponse({"error": "failed"}, status_code=500, headers=NO_STORE)


def sample_mode(request: Request) -> bool:
    cfg = getattr(request.app.state, "cfg", None)
    return bool(cfg is not None and cfg.sample_mode)


def _uuid(text: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(text)
    except ValueError:
        return None


@router.get("/api/market", response_model=MarketV1, responses=_READ)
def get_market(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    if sample_mode(request):  # before any session opens, so no table is read
        return JSONResponse({"detail": SAMPLE}, status_code=404, headers=NO_STORE)
    try:
        today = oslo_time(request.app.state.clock()).date()
        with request.app.state.db_factory() as session:
            items = [shown(r, today) for r in read_followed(session)]
        dates = [i.price.as_of for i in items if i.price.as_of is not None]
        body = MarketV1(
            rules_version=MOOD_RULES_VERSION,
            as_of=max(dates, default=None),
            followed=items,
        )
        return JSONResponse(body.model_dump(mode="json"), headers=NO_STORE)
    except Exception as exc:  # noqa: BLE001  type only
        return failed("read", exc)


def _stop(session: Session, follow_id: str) -> Response:
    key = _uuid(follow_id)
    if key is None or not stop_following(session, key):
        return refuse("stop", 404, "not_found")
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
    if sample_mode(request):
        return JSONResponse(REFUSED, status_code=403, headers=NO_STORE)
    if confirm != "true":
        return refuse("stop", 400, "confirm_needed")
    try:
        with request.app.state.db_factory() as session:  # no commit: rolls back
            return _stop(session, follow_id)
    except Exception as exc:  # noqa: BLE001  type only
        return failed("stop", exc)
