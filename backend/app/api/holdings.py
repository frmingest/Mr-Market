"""`POST /api/holdings/file`: the broker file in, towers out (S404-T5, plan "API contracts").

The body is the raw file, read into memory and never written anywhere; only its SHA-256 is kept. Order: sample
mode, content type, size, hash, parse, confirm, store; a refusal touches nothing. Replacing a snapshot needs
`confirm=true`. One log line per outcome: counts, outcome and error type only, never a name, ISIN, quantity or
hash (S404-AC9). A failure is caught here, so no traceback (which would carry the row values) is ever logged.
"""

from __future__ import annotations

import hashlib
import logging
from collections.abc import Callable
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from app.auth.gate import NO_STORE, require_owner
from app.config.auth_settings import AuthSettings
from app.models.world_facts import Account, PositionSnapshot
from app.records.imports.csv_parser import Refusal, parse_holdings
from app.records.imports.positions import ACCOUNT_NAME, store_holdings
from app.records.my_data.store import take_lock

log = logging.getLogger(__name__)

MAX_BYTES = 1_048_576
CONTENT_TYPE = "application/octet-stream"


def _answer(status: int, body: dict[str, object]) -> JSONResponse:
    return JSONResponse(body, status_code=status, headers=NO_STORE)


def _refuse(status: int, error: str, **more: object) -> JSONResponse:
    log.info("holdings upload: %s", error)
    return _answer(status, {"error": error, **more})


async def _read_capped(request: Request) -> bytes | None:
    """The body, or None once it passes the cap; nothing after that chunk is read."""
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > MAX_BYTES:
            return None
    return bytes(data)


def _newest(session: Session) -> tuple[str, str] | None:
    """(file hash, upload time) of the newest snapshot, or None before the first upload."""
    row = session.execute(
        select(PositionSnapshot.file_hash, PositionSnapshot.taken_at)
        .join(Account, Account.id == PositionSnapshot.account_id)
        .where(Account.name == ACCOUNT_NAME)
        .order_by(PositionSnapshot.taken_at.desc())
        .limit(1)
    ).first()
    if row is None:
        return None
    at: datetime = row.taken_at
    at = at.replace(tzinfo=UTC) if at.tzinfo is None else at.astimezone(UTC)
    return row.file_hash, at.isoformat()


def _take(
    session: Session, data: bytes, confirmed: bool, now: datetime
) -> JSONResponse:
    take_lock(session)  # never beside a full delete or bring back (S905)
    file_hash = hashlib.sha256(data).hexdigest()
    newest = _newest(session)
    if newest is not None and newest[0] == file_hash:
        log.info("holdings upload: same_file")
        return _answer(200, {"outcome": "same_file", "last_upload": newest[1]})
    # Parse before asking to replace: a bad file is refused at once, never after a "Replace your towers?" press.
    parsed = parse_holdings(data)
    if isinstance(parsed, Refusal):
        more: dict[str, object] = {"rows": list(parsed.rows)}
        if parsed.field is not None:
            more["field"] = parsed.field
        return _refuse(422, parsed.error, **more)
    if newest is not None and not confirmed:
        return _refuse(409, "confirm_needed")
    # The broker's layout has no cash line, so cash and its currency stay unknown.
    count = store_holdings(session, parsed.rows, None, file_hash, now)
    stored = _newest(session)
    if stored is None:  # the store just wrote one; never claim a time it did not keep
        raise RuntimeError("snapshot_missing")
    session.commit()
    log.info(
        "holdings upload: stored holdings=%d zero_skipped=%d",
        count,
        parsed.zero_skipped,
    )
    return _answer(
        200,
        {
            "outcome": "stored",
            "holdings_read": count,
            "zero_skipped": parsed.zero_skipped,
            "taken_at": stored[1],
        },
    )


def build_router(
    cfg: AuthSettings,
    clock: Callable[[], datetime],
    db_factory: Callable[[], Session],
) -> APIRouter:
    router = APIRouter()

    @router.post("/api/holdings/file")
    async def upload(request: Request, _: str = Depends(require_owner)) -> JSONResponse:
        # S402's write guard already answers 403 in front of this; the route refuses on its own too.
        if cfg.sample_mode:
            return _refuse(409, "sample_mode")
        kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
        if kind != CONTENT_TYPE:
            return _refuse(415, "not_a_file")
        data = await _read_capped(request)
        if data is None:
            return _refuse(413, "too_big")
        confirmed = request.query_params.get("confirm") == "true"

        def run() -> JSONResponse:
            try:
                with db_factory() as session:  # closing without commit rolls back
                    return _take(session, data, confirmed, clock())
            except Exception as exc:  # noqa: BLE001  the message may hold row values: type only
                log.error("holdings upload: failed %s", type(exc).__name__)
                return _answer(500, {"error": "failed"})

        return await run_in_threadpool(run)

    return router
