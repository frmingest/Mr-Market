"""`/api/my-data`: the owner's data as a whole (S905, plan "API contracts").

GET answers one copy of everything the game holds about the owner, as a file. The copy is built whole before the
first byte is sent, so a failure is an error and never a short file. Every failure is caught here and logged by its
type only: a database message can hold his rows (S905-AC12).
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from starlette.responses import JSONResponse, Response

from app.auth.gate import NO_STORE, require_owner
from app.config.auth_settings import AuthSettings
from app.facts.market.oslo_clock import oslo_time
from app.records.my_data import store
from app.records.my_data.copy_writer import write_copy
from app.records.my_data.limit_rule import COPIES_AN_HOUR, Slots

log = logging.getLogger(__name__)

PATH = "/api/my-data"


def _refuse(act: str, status: int, error: str) -> JSONResponse:
    log.info("my data %s: %s", act, error)
    return JSONResponse({"error": error}, status_code=status, headers=NO_STORE)


def _failed(act: str, exc: Exception) -> JSONResponse:
    log.error("my data %s: failed %s", act, type(exc).__name__)
    return JSONResponse({"error": "failed"}, status_code=500, headers=NO_STORE)


def file_name(now: datetime) -> str:
    return f"mr-market-{oslo_time(now).date().isoformat()}.json"


def build_router(
    cfg: AuthSettings,
    clock: Callable[[], datetime],
    db_factory: Callable[[], Session],
) -> APIRouter:
    router = APIRouter()
    copies = Slots(COPIES_AN_HOUR)

    @router.get(PATH)
    def save_copy(_: str = Depends(require_owner)) -> Response:
        if cfg.sample_mode:
            return _refuse("copy", 404, "sample_mode")
        now = clock()
        if not copies.take(now):
            return _refuse("copy", 429, "too_many")
        try:
            with db_factory() as session:
                rows = store.read_everything(session)
            data = write_copy(rows, now)
        except Exception as exc:  # noqa: BLE001  the message may hold row values: type only
            return _failed("copy", exc)
        log.info("my data copy: saved rows=%d", sum(len(r) for r in rows.values()))
        return Response(
            data,
            media_type="application/json",
            headers={
                **NO_STORE,
                "Content-Disposition": f'attachment; filename="{file_name(now)}"',
            },
        )

    return router
