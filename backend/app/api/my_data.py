"""`/api/my-data`: the owner's data as a whole (S905, plan "API contracts").

GET answers one copy of everything the game holds about the owner, as a file. The copy is built whole before the
first byte is sent, so a failure is an error and never a short file. Every failure is caught here and logged by its
type only: a database message can hold his rows (S905-AC12).

DELETE removes every row of the owner's and the game's records in one transaction, and leaves the sign-in records.
It needs `confirm=true` (constitution rule 8).
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from starlette.responses import JSONResponse, Response

from app.auth.gate import NO_STORE, require_owner
from app.config.auth_settings import AuthSettings
from app.facts.market.oslo_clock import oslo_time
from app.records.my_data import store
from app.records.my_data.copy_writer import write_copy
from app.records.my_data.limit_rule import CHANGES_AN_HOUR, COPIES_AN_HOUR, Slots

log = logging.getLogger(__name__)

PATH = "/api/my-data"


def _refuse(act: str, status: int, error: str) -> JSONResponse:
    log.info("my data %s: %s", act, error)
    return JSONResponse({"error": error}, status_code=status, headers=NO_STORE)


def _failed(act: str, exc: Exception) -> JSONResponse:
    log.error("my data %s: failed %s", act, type(exc).__name__)
    return JSONResponse({"error": "failed"}, status_code=500, headers=NO_STORE)


def _confirmed(request: Request) -> bool:
    return request.query_params.get("confirm") == "true"


def file_name(now: datetime) -> str:
    return f"mr-market-{oslo_time(now).date().isoformat()}.json"


def build_router(
    cfg: AuthSettings,
    clock: Callable[[], datetime],
    db_factory: Callable[[], Session],
) -> APIRouter:
    router = APIRouter()
    copies = Slots(COPIES_AN_HOUR)
    changes = Slots(CHANGES_AN_HOUR)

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

    @router.delete(PATH)
    def delete_everything(
        request: Request, _: str = Depends(require_owner)
    ) -> JSONResponse:
        # S402's write guard already answers 403 in front of this; the route refuses on its own too.
        if cfg.sample_mode:
            return _refuse("delete", 404, "sample_mode")
        if not _confirmed(request):
            return _refuse("delete", 409, "confirm_needed")
        if not changes.take(clock()):
            return _refuse("delete", 429, "too_many")
        try:
            with db_factory() as session:  # closing without commit rolls back
                store.take_lock(session)
                count = store.delete_kinds(session, "mine", "game")
                session.commit()
        except Exception as exc:  # noqa: BLE001  the message may hold row values: type only
            return _failed("delete", exc)
        log.info("my data delete: deleted rows=%d", count)
        return JSONResponse({"outcome": "deleted"}, headers=NO_STORE)

    return router
