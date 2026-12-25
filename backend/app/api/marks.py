"""`GET /api/marks`: the raven and the returns ring of each held tower (S112-T2, plan decisions 7 and 8).

Read only: no call goes out and nothing is written. It is apart from the world answer, which feeds the frozen
nightly frame. Sample mode answers from made-up marks, before any session opens. A failure is logged by its
type, never with a name or a figure.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, Request
from starlette.responses import JSONResponse

from app.auth.gate import NO_STORE, require_owner
from app.facts.market.oslo_clock import oslo_time
from app.records.marks_read import read_marks
from app.schemas.marks_v1 import MarksV1
from app.world.sample_marks import sample_marks

log = logging.getLogger(__name__)
router = APIRouter()


@router.get("/api/marks", response_model=MarksV1)
def get_marks(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
    try:
        cfg = getattr(request.app.state, "cfg", None)
        if cfg is not None and cfg.sample_mode:  # no table is read
            body = sample_marks()
        else:
            today = oslo_time(request.app.state.clock()).date()
            with request.app.state.db_factory() as session:
                body = read_marks(session, today)
        return JSONResponse(body.model_dump(mode="json"), headers=NO_STORE)
    except Exception as exc:  # noqa: BLE001  type only
        log.error("marks: failed %s", type(exc).__name__)
        return JSONResponse({"error": "failed"}, status_code=500, headers=NO_STORE)
