"""`GET /api/storm`: each tower's price after each fall (S111-T1, plan decisions 1 to 3).

The inputs come through the world's own source and `build_world`, so a price is fresh here exactly when it is fresh
in the world. No outside call and nothing is written. A failure is logged by its type only.
"""

from __future__ import annotations

import logging
from decimal import Decimal

from fastapi import APIRouter, Depends
from starlette.responses import JSONResponse

from app.auth.gate import NO_STORE, require_owner
from app.engine.tables import storm_v1 as table
from app.engine.world_rules.storm_v1 import storm_price
from app.schemas.storm_v1 import StormTowerV1, StormV1
from app.schemas.world_v1 import Tower
from app.world.build import build_world
from app.world.sources import WorldSource, get_world_source

log = logging.getLogger(__name__)
router = APIRouter()

NOT_ABOVE_ZERO = "price is not above zero"
TOO_SMALL = "price too small to show"


def _money(value: Decimal) -> str:
    """Every place the price has, and at least two."""
    whole, _, places = format(value, "f").partition(".")
    return f"{whole}.{places.ljust(2, '0')}"


def _unpriced(tower_id: str, reason: str | None) -> StormTowerV1:
    return StormTowerV1(
        id=tower_id, currency=None, price=None, as_of=None, after=None, reason=reason
    )


def _tower(tower: Tower) -> StormTowerV1:
    fact = tower.price
    if fact.amount is None:
        return _unpriced(tower.id, fact.reason)
    price = Decimal(fact.amount)
    after = [storm_price(price, fall) for fall in table.FALLS]
    shown = [format(value, "f") for value in after if value is not None]
    if len(shown) != len(after):
        return _unpriced(
            tower.id, TOO_SMALL if price.is_finite() and price > 0 else NOT_ABOVE_ZERO
        )
    return StormTowerV1(
        id=tower.id,
        currency=fact.currency,
        price=_money(price),
        as_of=fact.as_of,
        after=shown,
        reason=None,
    )


@router.get("/api/storm", response_model=StormV1)
def get_storm(
    _: str = Depends(require_owner),
    source: WorldSource = Depends(get_world_source),
) -> JSONResponse:
    try:
        inputs = source.inputs()
        body = StormV1(
            rules_version=table.STORM_RULES_VERSION,
            as_of=inputs.judged_on,
            falls=[format(fall, "f") for fall in table.FALLS],
            towers=[_tower(t) for t in build_world(inputs).towers],
        )
        return JSONResponse(body.model_dump(mode="json"), headers=NO_STORE)
    except Exception as exc:  # noqa: BLE001  type only
        log.error("storm: failed %s", type(exc).__name__)
        return JSONResponse({"error": "failed"}, status_code=500, headers=NO_STORE)
