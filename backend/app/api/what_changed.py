"""`GET /api/what-changed?since=YYYY-MM-DD`: the cards whose mood change counts (S105-T2, plan decision 5).

Closed by the session gate; `require_owner` refuses again on its own. Sample mode answers before any session
opens, so no table is read (S105-AC2). Otherwise one query reads the newest frame and the frame for exactly
`since`; `what_changed_v1.judge` decides each tower. No `since`, a `since` not before the newest night, or a
night with no frame: no cards, never a neighbour's frame. The route only reads and computes nothing itself.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse

from app.api.frames import SAMPLE
from app.auth.gate import require_owner
from app.engine.world_rules.what_changed_v1 import judge
from app.frames.store import read_latest, read_latest_and
from app.schemas.frame_v1 import FrameV1
from app.schemas.what_changed_v1 import ChangedFact, WhatChangedCard, WhatChangedV1

router = APIRouter()

HEADERS = {"Cache-Control": "private, no-cache", "Vary": "Cookie"}
_SAMPLE: dict[int | str, dict[str, Any]] = {404: {"description": SAMPLE}}


def cards_for(last: FrameV1, today: FrameV1) -> list[WhatChangedCard]:
    """One card per tower in today's frame whose change counts; a tower missing last time has none."""
    before = {e.tower: e for e in last.entries}
    cards: list[WhatChangedCard] = []
    for entry in today.entries:
        old = before.get(entry.tower)
        verdict = judge(old, entry)
        if not verdict.counts or old is None:
            continue
        changed = verdict.changed
        cards.append(
            WhatChangedCard.model_validate(
                {
                    "tower": entry.tower,
                    "was": old.mood.value,
                    "now": entry.mood.value,
                    "right": verdict.right,
                    "changed": None
                    if changed is None
                    else ChangedFact(fact=changed.fact, value=changed.value),
                }
            )
        )
    return cards


def _answer(body: WhatChangedV1) -> JSONResponse:
    return JSONResponse(body.model_dump(mode="json"), headers=HEADERS)


@router.get("/api/what-changed", response_model=WhatChangedV1, responses=_SAMPLE)
def get_what_changed(
    request: Request, since: date | None = None, _: str = Depends(require_owner)
) -> JSONResponse:
    cfg = getattr(request.app.state, "cfg", None)
    if cfg is not None and cfg.sample_mode:
        return JSONResponse({"detail": SAMPLE}, status_code=404, headers=HEADERS)
    with request.app.state.db_factory() as session:
        if since is None:
            latest, last = read_latest(session), None
        else:
            latest, last = read_latest_and(session, since)
    today = latest.day if latest is not None else None
    cards: list[WhatChangedCard] = []
    if (
        latest is not None
        and last is not None
        and since is not None
        and since < latest.day
    ):
        cards = cards_for(last, latest)
    return _answer(WhatChangedV1(today=today, since=since, cards=cards))
