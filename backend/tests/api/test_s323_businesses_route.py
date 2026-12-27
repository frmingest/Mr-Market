"""S323-T3: the two routes, every refusal, and no fact moves (S323-AC4 and AC5).

TestClient, in-memory SQLite, sockets refused, a clock that starts on 2026-12-07. Made-up names only (D-009).
"""

from __future__ import annotations

import ast
import logging
import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import get_args

import pytest
from sqlalchemy import select

from app.api import businesses as route
from app.engine.sectors import SECTORS
from app.frames.build import frame_from_world
from app.models.businesses import Business
from app.models.world_facts import Company
from app.schemas.businesses_v1 import BusinessName
from app.world.build import build_world
from app.world.sample_guard import REFUSED
from app.world.sources import RealSource
from tests.api.library_town import hold, report
from tests.api.marks_town import five
from tests.api.test_s404_holdings_route import (
    DEMO1,
    PIP,
    Town,
    _town,
    blob,
)
from tests.integration import newsweb_town
from tests.integration.price_job_helpers import no_outside_call
from tests.integration.world_town import seed_town

__all__ = ["no_outside_call"]  # autouse fixture: sockets refused

URL = "/api/businesses"
BACKEND = Path(__file__).resolve().parents[2]
TODAY = date(2026, 12, 7)
NAME = "Pip's Lemonade"


@pytest.fixture()
def town() -> Iterator[Town]:
    t = _town()
    with t.client:
        yield t


def pip(town: Town) -> uuid.UUID:
    return hold(town, NAME)[NAME]


def read(town: Town) -> list[dict]:  # type: ignore[type-arg]
    r = town.client.get(URL)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    body = r.json()
    assert (body["rules_version"], body["as_of"]) == ("businesses_v1", str(TODAY))
    return body["companies"]


def put(town: Town, company: object, name: str | None):  # type: ignore[no-untyped-def]
    return town.client.put(f"{URL}/{company}", json={"business": name})


def stored(town: Town) -> list[tuple[object, ...]]:
    with town.factory() as db:
        return [
            (b.looked_up, b.looked_up_on, b.picked, b.picked_on)
            for b in db.scalars(select(Business))
        ]


def looked_up(town: Town, company: uuid.UUID, name: str, on: date) -> None:
    with town.factory() as db:
        db.add(
            Business(
                company_id=company,
                looked_up=name,
                source="Yahoo Finance",
                looked_up_on=on,
            )
        )
        db.commit()


UNKNOWN = {
    "business": None,
    "origin": None,
    "on": None,
    "old": False,
    "looked_up": None,
}


def test_s323_ac5_the_twelve_names_are_one_list() -> None:
    assert get_args(BusinessName) == SECTORS


def test_s323_ac5_one_pick(town: Town, caplog: pytest.LogCaptureFixture) -> None:
    company = pip(town)
    assert read(town) == [{"id": str(company), **UNKNOWN}]
    with caplog.at_level(logging.INFO):
        first = put(town, company, "Energy")
        second = put(town, company, "Diversified Fund")
    assert (first.status_code, second.status_code) == (200, 200)
    picked = {
        "id": str(company),
        "business": "Diversified Fund",
        "origin": "picked",
        "on": str(TODAY),
        "old": False,
        "looked_up": None,
    }
    assert second.json() == picked
    assert read(town) == [picked]
    assert stored(town) == [(None, None, "Diversified Fund", TODAY)]
    ours = " ".join(r.getMessage() for r in caplog.records if r.name.startswith("app"))
    assert "business: stored" in ours
    assert "Diversified" not in ours and str(company) not in ours


def test_s323_ac5_the_pick_beats_the_lookup_and_is_taken_back(town: Town) -> None:
    company = pip(town)
    before = TODAY - timedelta(days=20)
    looked_up(town, company, "Utilities", before)
    body = put(town, company, "Energy").json()
    assert (body["business"], body["origin"], body["looked_up"]) == (
        "Energy",
        "picked",
        "Utilities",
    )
    back = put(town, company, None)
    assert back.status_code == 200
    assert back.json() == {
        "id": str(company),
        "business": "Utilities",
        "origin": "looked_up",
        "on": str(before),
        "old": False,
        "looked_up": "Utilities",
    }
    assert stored(town) == [("Utilities", before, None, None)]


def test_s323_ac5_taking_back_nothing_stores_nothing(town: Town) -> None:
    company = pip(town)
    assert put(town, company, None).json() == {"id": str(company), **UNKNOWN}
    assert stored(town) == []


@pytest.mark.parametrize(("age", "old"), [(0, False), (400, False), (401, True)])
def test_s323_ac6_looked_up_grows_old_after_400_days(
    town: Town, age: int, old: bool
) -> None:
    company = pip(town)
    looked_up(town, company, "Energy", TODAY - timedelta(days=age))
    assert read(town)[0]["old"] is old
    assert put(town, company, "Materials").json()["old"] is False  # a pick never


def test_s323_ac6_an_old_pick_is_not_old(town: Town) -> None:
    company = pip(town)
    assert put(town, company, "Energy").status_code == 200
    town.clock.now += timedelta(days=900)
    with town.factory() as db:
        from tests.auth_helpers import make_session, make_settings

        cookie = make_session(db, make_settings(), now=town.clock.now)
    town.client.cookies.set("__Host-mm_session", cookie)
    (row,) = town.client.get(URL).json()["companies"]
    assert (row["old"], row["on"]) == (False, str(TODAY))


def test_s323_ac5_only_held_companies_in_name_order(town: Town) -> None:
    ids = hold(town, "Zebra Socks", NAME, "apple Carts")
    assert [r["id"] for r in read(town)] == [
        str(ids[n]) for n in ("apple Carts", NAME, "Zebra Socks")
    ]


@pytest.mark.parametrize(
    "body",
    [
        b'{"business": "Consumer Defensive"}',
        b'{"business": "energy"}',
        b'{"business": ""}',
        b'{"business": 1}',
        b'{"business": ["Energy"]}',
        b"{}",
        b'{"business": "Energy", "more": 1}',
        b"[]",
        b"Energy",
        b"",
        b"[" * 900,
    ],
)
def test_s323_ac5_a_pick_outside_the_twelve_is_refused(town: Town, body: bytes) -> None:
    company = pip(town)
    r = town.client.put(
        f"{URL}/{company}",
        content=body,
        headers={"Content-Type": "application/json"},
    )
    assert (r.status_code, r.json()) == (422, {"error": "not_valid"})
    assert stored(town) == []


def test_s323_ac5_another_content_type_is_refused(town: Town) -> None:
    company = pip(town)
    r = town.client.put(
        f"{URL}/{company}",
        content=b'{"business": "Energy"}',
        headers={"Content-Type": "text/plain"},
    )
    assert r.status_code == 422 and stored(town) == []


def test_s323_ac5_too_big_is_refused(town: Town) -> None:
    company = pip(town)
    r = put(town, company, "x" * route.MAX_BYTES)
    assert (r.status_code, r.json()) == (413, {"error": "too_big"})
    assert stored(town) == []


@pytest.mark.parametrize("company", [uuid.UUID(int=5), "PIP"])
def test_s323_ac5_a_company_not_held_is_refused(town: Town, company: object) -> None:
    pip(town)
    r = put(town, company, "Energy")
    assert (r.status_code, r.json()) == (404, {"error": "not_held"})
    assert stored(town) == []


def test_s323_ac5_a_company_sold_since_is_refused(town: Town) -> None:
    company = pip(town)
    town.clock.now += timedelta(minutes=1)
    with town.factory() as db:
        db.execute(Company.metadata.tables["positions"].delete())
        db.commit()
    assert put(town, company, "Energy").status_code == 404
    assert stored(town) == []


def test_s323_ac5_signed_out_is_refused() -> None:
    t = _town(signed=False)
    with t.client:
        company = pip(t)
        assert t.client.get(URL).status_code == 401
        assert put(t, company, "Energy").status_code == 401
        assert stored(t) == []


def test_s323_ac5_sample_mode_is_refused() -> None:
    t = _town(sample=True)
    with t.client:
        company = pip(t)
        assert t.client.get(URL).status_code == 404
        r = put(t, company, "Energy")
        assert (r.status_code, r.json()) == (403, REFUSED)
        assert stored(t) == []


def test_s323_ac5_a_failed_save_stores_nothing(
    town: Town, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    company = pip(town)

    def broken(*_: object) -> None:
        raise RuntimeError(f"Energy {company}")

    monkeypatch.setattr(route, "pick", broken)
    with caplog.at_level(logging.INFO):
        r = put(town, company, "Energy")
    assert (r.status_code, r.json()) == (500, {"error": "failed"})
    assert "RuntimeError" in caplog.text and "Energy" not in caplog.text
    assert stored(town) == []


def test_s323_ac5_a_pick_survives_a_weekend_run_and_an_upload(town: Town) -> None:
    assert town.upload(blob([PIP])).status_code == 200
    (company,) = [r["id"] for r in read(town)]
    assert put(town, company, "Energy").status_code == 200
    with town.factory() as db:
        row = db.scalars(select(Company)).one()
        row.price_symbol = "PIP.OL"
        db.commit()
    asked: list[str] = []
    newsweb_town.run(
        town.factory,
        newsweb_town.Newsweb(),
        lookup=lambda s: asked.append(s) or "Utilities",
    )
    assert asked == []  # a picked one is not asked about
    assert town.upload(blob([PIP, DEMO1])).status_code == 200
    by_id = {r["id"]: r for r in read(town)}
    assert (by_id[company]["business"], by_id[company]["origin"]) == (
        "Energy",
        "picked",
    )


# S323-AC4 ---------------------------------------------------------------------------------

WORLD_ROUTES = ("/api/world", "/api/marks", "/api/library", "/api/storm")


def _facts(town: Town) -> list[bytes]:
    """Every answer a fact is read from, and the nightly frame, as bytes."""
    out = []
    for url in WORLD_ROUTES:
        r = town.client.get(url)
        assert r.status_code == 200, url
        out.append(r.content)
    with town.factory() as db:
        world = build_world(RealSource(db, today=lambda: TODAY).inputs())
    out.append(world.model_dump_json().encode())
    out.append(frame_from_world(world, TODAY).model_dump_json().encode())
    return out


def test_s323_ac4_no_fact_moves(town: Town) -> None:
    seed_town(town.factory)
    with town.factory() as db:
        companies = list(db.scalars(select(Company).order_by(Company.name)))
        ids = [c.id for c in companies]
        sectors = [c.sector for c in companies]
        kinds = {c.instrument_type for c in companies}
    assert "Financials" in sectors and kinds - {"stock", None}  # a bank and a fund
    report(town, ids[0], "500", datetime(2026, 11, 20, 7, tzinfo=UTC), *five())
    report(town, ids[1], "501", datetime(2026, 11, 20, 7, tzinfo=UTC))  # not read
    before = _facts(town)
    for name in SECTORS:
        with town.factory() as db:
            db.execute(Business.__table__.delete())  # type: ignore[attr-defined]
            db.add_all(
                Business(company_id=i, picked=name, picked_on=TODAY) for i in ids
            )
            db.commit()
        assert {r["business"] for r in read(town)} == {name}
        assert _facts(town) == before, name
    with town.factory() as db:
        assert [
            c.sector for c in db.scalars(select(Company).order_by(Company.name))
        ] == sectors


def test_s323_ac4_who_imports_a_business() -> None:
    """Nothing that builds the world, a frame or a rule may read a business."""
    mine = (
        "app.models.businesses",
        "app.records.businesses",
        "app.engine.business",
        "app.engine.tables.businesses_v1",
    )
    users = set()
    for path in (BACKEND / "app").rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            names: list[str] = []
            if isinstance(node, ast.ImportFrom):
                module = node.module or ""
                names = [module, *(f"{module}.{a.name}" for a in node.names)]
            elif isinstance(node, ast.Import):
                names = [a.name for a in node.names]
            if any(n in mine for n in names):
                users.add(path.relative_to(BACKEND / "app").as_posix())
    assert users == {
        "api/businesses.py",
        "engine/business.py",
        "jobs/business_step.py",
        "models/__init__.py",
        "records/businesses.py",
        "records/my_data/copy_reader.py",  # the source name, to judge a copy
        "schemas/businesses_v1.py",
    }
