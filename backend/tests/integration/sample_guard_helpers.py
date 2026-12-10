"""S402-T3 helpers: a planted write route and row counts, for the sample guard's API tests."""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session, sessionmaker

from app.auth.gate import require_owner
from app.config.auth_settings import AuthSettings
from app.main import create_app
from app.models import Base
from app.models.world_facts import WORLD_TABLES, Company

WRITE_METHODS = ("POST", "PUT", "PATCH", "DELETE")
EXEMPT = {"/api/auth/login", "/api/auth/logout"}
REFUSED = {"detail": "This is the sample town: nothing is saved."}


def fill(path: str) -> str:
    return path.replace("{", "x").replace("}", "")


def row_counts(factory: sessionmaker[Session]) -> dict[str, int]:
    with factory() as db:
        return {
            t.name: db.scalar(select(func.count()).select_from(t)) or 0
            for t in Base.metadata.sorted_tables
            if t.name in WORLD_TABLES
        }


def plant_holdings(
    cfg: AuthSettings, factory: sessionmaker[Session], now: Callable[[], datetime]
) -> TestClient:
    """An app with a planted /api/holdings that would add a company row if the guard let it through."""
    app = create_app(cfg, now, db_factory=factory)

    def add(_: object = Depends(require_owner)) -> dict[str, str]:
        with factory() as db:
            db.add(
                Company(
                    name="Planted",
                    ticker="PLT",
                    exchange="XMAD",
                    instrument_type="equity",
                    currency="COI",
                )
            )
            db.commit()
        return {"saved": "yes"}

    app.add_api_route("/api/holdings", add, methods=list(WRITE_METHODS))
    return TestClient(app, base_url="https://testserver", raise_server_exceptions=False)
