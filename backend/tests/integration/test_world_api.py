"""S401-T5: the world address. Criteria: S401-AC1, S401-AC5, S401-AC6, S401-AC9.
S405-T4 adds S405-AC7, S405-AC8 and S405-AC13 (API half) at the end.

TestClient on https://testserver, in-memory SQLite, a fixed clock, a session made in code, sockets blocked.
The test town is S402's 30 made-up companies stored as rows (real mode, sample mode off).
"""

from __future__ import annotations

import gzip
import json
import re
import socket
import subprocess
import sys
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, delete, select, text, update
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import open_routes
from app.main import create_app
from app.models import Base
from app.models.prices import FxRate
from app.models.world_facts import (
    WORLD_TABLES,
    Company,
    FinancialFact,
    PricePoint,
    WorthRange,
)
from app.world.inputs import WorldInputs, read_sample_inputs
from app.world.sources import RealSource, get_world_source
from tests.auth_helpers import make_session, make_settings
from tests.integration.world_town import WorldWriteWatcher, seed_town

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
TOWN_DAY = date(2026, 12, 1)
COOKIE = "__Host-mm_session"
KEYS = {"rules_version", "as_of", "mode", "places", "towers", "note"}
TOWER_KEYS = {"id", "name", "size", "wall", "mood", "worth_range", "price"}


@pytest.fixture(autouse=True)
def no_outside_call(monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(*_a: object, **_k: object) -> None:
        raise AssertionError("an outside call was made")

    monkeypatch.setattr(socket.socket, "connect", refuse)
    monkeypatch.setattr(socket, "create_connection", refuse)


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    f = sessionmaker(bind=engine)
    seed_town(f)
    return f


@pytest.fixture()
def cfg():  # type: ignore[no-untyped-def]
    return make_settings()


@pytest.fixture()
def app(cfg, factory) -> FastAPI:  # type: ignore[no-untyped-def]
    application = create_app(cfg, lambda: NOW, db_factory=factory)

    def source() -> Iterator[RealSource]:
        with factory() as db:
            yield RealSource(db, today=lambda: TOWN_DAY)

    application.dependency_overrides[get_world_source] = source
    return application


@pytest.fixture()
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(
        app, base_url="https://testserver", raise_server_exceptions=False
    ) as c:
        yield c


@pytest.fixture()
def signed_in(client: TestClient, cfg, factory) -> TestClient:  # type: ignore[no-untyped-def]
    with factory() as db:
        client.cookies.set(COOKIE, make_session(db, cfg, now=NOW))
    return client


def test_s401_ac1_real_seam_gives_200(
    cfg,
    factory: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,  # type: ignore[no-untyped-def]
) -> None:
    """No dependency override: the real `get_world_source` runs, with its clock pinned."""
    real = RealSource
    monkeypatch.setattr(
        "app.world.sources.RealSource", lambda db: real(db, today=lambda: TOWN_DAY)
    )
    application = create_app(cfg, lambda: NOW, db_factory=factory)
    assert get_world_source not in application.dependency_overrides
    with TestClient(application, base_url="https://testserver") as c:
        with factory() as db:
            c.cookies.set(COOKIE, make_session(db, cfg, now=NOW))
        r = c.get("/api/world")
    assert r.status_code == 200
    assert len(r.json()["towers"]) == 30


def test_s401_ac1_one_answer_holds_every_key(signed_in: TestClient) -> None:
    r = signed_in.get("/api/world")
    assert r.status_code == 200
    body = r.json()
    assert set(body) == KEYS
    assert body["mode"] == "real"
    assert body["rules_version"]["world_rules"] == "world_rules_v2"
    assert len(body["towers"]) == 30
    assert all(set(t) == TOWER_KEYS for t in body["towers"])
    assert len(body["places"]) == 4
    assert body["note"]
    newest = max(
        t[k]["as_of"]
        for t in body["towers"]
        for k in ("size", "wall", "mood", "worth_range", "price")
        if t[k]["as_of"]
    )
    assert body["as_of"] == newest
    assert r.headers["etag"].startswith('"w1-')
    assert r.headers["cache-control"] == "private, no-cache"
    assert r.headers["vary"] == "Cookie"
    pip = [t for t in body["towers"] if t["name"] == "Pip's Lemonade"]
    assert len(pip) == 1


def test_s401_ac5_no_outside_call_no_world_write_within_budget(
    signed_in: TestClient, factory: sessionmaker[Session]
) -> None:
    with WorldWriteWatcher(factory.kw["bind"]) as watch:
        r = signed_in.get("/api/world")
    assert r.status_code == 200
    assert watch.hits == []
    assert watch.statements > 0, "the watcher saw no statements: no listener"
    queries = int(r.headers["x-db-queries"])
    assert 1 <= queries <= 15, queries
    assert len(gzip.compress(r.content)) <= 150 * 1024
    print(
        f"S401-AC5 measured: {queries} queries, {len(gzip.compress(r.content))} B gzip"
    )


def test_s401_ac5_session_write_passes(
    signed_in: TestClient, factory: sessionmaker[Session]
) -> None:
    """The gate may touch its own session row; that is not a world write."""
    with WorldWriteWatcher(factory.kw["bind"]) as watch, factory() as db:
        db.execute(text("UPDATE owner_sessions SET last_used_at = last_used_at"))
        db.commit()
    assert watch.hits == []
    assert watch.statements >= 1


def test_s401_ac5_world_write_fails(factory: sessionmaker[Session]) -> None:
    with (
        WorldWriteWatcher(factory.kw["bind"]) as watch,
        factory() as db,
        pytest.raises(AssertionError),
    ):
        db.execute(text("UPDATE price_points SET source = 'x'"))
    assert watch.hits
    assert "price_points" in WORLD_TABLES


def test_s401_ac5_imports_no_provider() -> None:
    code = (
        "import sys, app.api.world, app.world.build, app.world.gather, app.world.sources;"
        "bad=[m for m in sys.modules if m.startswith('app.providers')];"
        "print(','.join(bad)); sys.exit(1 if bad else 0)"
    )
    done = subprocess.run(
        [sys.executable, "-c", code],
        capture_output=True,
        text=True,
        check=False,
        cwd=str(Path(__file__).resolve().parents[2]),
    )
    assert done.returncode == 0, done.stdout + done.stderr


def _tag(c: TestClient) -> str:
    return c.get("/api/world").headers["etag"]


def test_s401_ac6_same_etag_gives_304_no_body(signed_in: TestClient) -> None:
    tag = _tag(signed_in)
    r = signed_in.get("/api/world", headers={"If-None-Match": tag})
    assert r.status_code == 304
    assert r.content == b""
    assert r.headers["etag"] == tag
    again = signed_in.get("/api/world", headers={"If-None-Match": f'W/{tag}, "x"'})
    assert again.status_code == 304
    other = signed_in.get(
        "/api/world", headers={"If-None-Match": '"w1-' + "0" * 32 + '"'}
    )
    assert other.status_code == 200 and other.content


def test_s401_ac6_changed_fact_new_etag(
    signed_in: TestClient, factory: sessionmaker[Session]
) -> None:
    tag = _tag(signed_in)
    with factory() as db:
        p = db.query(PricePoint).first()
        assert p is not None
        p.value = p.value + Decimal(1)
        db.commit()
    r = signed_in.get("/api/world", headers={"If-None-Match": tag})
    assert r.status_code == 200
    assert r.headers["etag"] != tag


def test_s401_ac6_changed_rule_version_new_etag(
    signed_in: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    tag = _tag(signed_in)
    monkeypatch.setattr("app.world.build.WORLD_RULES", "world_rules_v3")
    r = signed_in.get("/api/world", headers={"If-None-Match": tag})
    assert r.status_code == 200
    assert r.headers["etag"] != tag
    assert r.json()["rules_version"]["world_rules"] == "world_rules_v3"


def test_s401_ac9_signed_out_gets_401_never_304(client: TestClient) -> None:
    tag = '"w1-' + "ab" * 16 + '"'
    for headers in ({}, {"If-None-Match": tag}, {"If-None-Match": "*"}):
        r = client.get("/api/world", headers=headers)
        assert r.status_code == 401
        assert r.json() == {"detail": "Sign in first"}
        assert "etag" not in r.headers
        assert "tower" not in r.text and "Pip" not in r.text
    client.cookies.set(COOKIE, "ab" * 18)
    bad = client.get("/api/world")
    assert bad.status_code == 401


def test_s401_ac9_fake_source_also_401(client: TestClient, app: FastAPI) -> None:
    calls: list[str] = []

    class Fake:
        def inputs(self) -> WorldInputs:
            calls.append("read")
            return read_sample_inputs()

    app.dependency_overrides[get_world_source] = Fake
    for headers in ({}, {"If-None-Match": '"w1-' + "ab" * 16 + '"'}):
        r = client.get("/api/world", headers=headers)
        assert r.status_code == 401 and r.status_code != 304
        assert "towers" not in r.text
    assert calls == []


def test_s401_ac9_world_not_on_open_list() -> None:
    assert "/api/world" not in open_routes.OPEN_PATHS
    assert open_routes.classify("GET", "/api/world", None, assets_dir=None) == "guarded"
    assert (
        open_routes.classify("GET", "/api/world", "text/html", assets_dir=None)
        == "guarded"
    )


# ---- S401-AC2: the fixed shape ----------------------------------------------------------------


def _resolve(doc: dict, node: dict) -> dict:  # type: ignore[type-arg]
    while "$ref" in node:
        target = doc
        for part in node["$ref"].removeprefix("#/").split("/"):
            target = target[part]
        node = target
    return node


def _violations(doc: dict, node: dict, value: object, at: str = "$") -> list[str]:  # type: ignore[type-arg]
    """A small JSON-schema reader for what pydantic writes: no new dependency."""
    node = _resolve(doc, node)
    if "anyOf" in node:
        tries = [_violations(doc, n, value, at) for n in node["anyOf"]]
        return [] if any(not t for t in tries) else [f"{at}: matches no alternative"]
    if "const" in node and value != node["const"]:
        return [f"{at}: not {node['const']!r}"]
    if "enum" in node and value not in node["enum"]:
        return [f"{at}: {value!r} not in enum"]
    kind = node.get("type")
    if kind == "null":
        return [] if value is None else [f"{at}: want null"]
    if kind == "object":
        if not isinstance(value, dict):
            return [f"{at}: want object"]
        props = node.get("properties", {})
        out = [f"{at}.{k}: missing" for k in node.get("required", []) if k not in value]
        if node.get("additionalProperties") is False:
            out += [f"{at}.{k}: extra key" for k in value if k not in props]
        for k, v in value.items():
            if k in props:
                out += _violations(doc, props[k], v, f"{at}.{k}")
        return out
    if kind == "array":
        if not isinstance(value, list):
            return [f"{at}: want array"]
        return [
            m
            for i, v in enumerate(value)
            for m in _violations(doc, node.get("items", {}), v, f"{at}[{i}]")
        ]
    wanted = {
        "string": str,
        "integer": int,
        "boolean": bool,
        "number": (int, float),
    }.get(kind or "")
    if wanted is not None and (
        not isinstance(value, wanted) or (kind != "boolean" and isinstance(value, bool))
    ):
        return [f"{at}: want {kind}"]
    return []


def _contract() -> dict:  # type: ignore[type-arg]
    import json

    from scripts.export_openapi import CONTRACT

    return json.loads(CONTRACT.read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def test_s401_ac2_response_matches_schema(signed_in: TestClient) -> None:
    doc = _contract()
    schema = doc["paths"]["/api/world"]["get"]["responses"]["200"]["content"][
        "application/json"
    ]["schema"]
    r = signed_in.get("/api/world")
    assert r.status_code == 200
    assert _violations(doc, schema, r.json()) == []


def test_s401_ac2_checker_catches_a_changed_shape(signed_in: TestClient) -> None:
    doc = _contract()
    schema = doc["paths"]["/api/world"]["get"]["responses"]["200"]["content"][
        "application/json"
    ]["schema"]
    body = signed_in.get("/api/world").json()
    body["surprise"] = 1
    del body["note"]
    body["towers"][0]["size"] = 5
    found = _violations(doc, schema, body)
    assert "$.surprise: extra key" in found
    assert "$.note: missing" in found
    assert any(m.startswith("$.towers[0].size") for m in found)


def test_s401_ac2_openapi_is_current() -> None:
    from scripts.export_openapi import CONTRACT, build_contract

    assert CONTRACT.read_text(encoding="utf-8") == build_contract()
    assert build_contract() == build_contract()


def test_s401_ac2_check_flag_fails_on_stale_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from scripts import export_openapi

    stale = tmp_path / "openapi.json"
    stale.write_text("{}\n", encoding="utf-8")
    monkeypatch.setattr(export_openapi, "CONTRACT", stale)
    assert export_openapi.main(["--check"]) == 1
    assert export_openapi.main([]) == 0
    assert export_openapi.main(["--check"]) == 0


MOVE_KEYS = re.compile(r"change|move|prev|delta|percent|arrow|trend", re.IGNORECASE)
MOVE_WORDS = re.compile(
    r"\b(up|down|rise|rose|rising|fall|fell|falling|gain|loss|change[sd]?|previous|yesterday|earlier)\b|[▲▼↑↓]|%",
    re.IGNORECASE,
)


def _pip(client: TestClient) -> dict[str, object]:
    towers = client.get("/api/world").json()["towers"]
    return next(t for t in towers if t["name"] == "Pip's Lemonade")


def _pip_id(factory: sessionmaker[Session]) -> object:
    with factory() as db:
        return db.scalars(
            select(Company.id).where(Company.name == "Pip's Lemonade")
        ).one()


def test_s405_ac7_fresh_price_no_range_masked(
    signed_in: TestClient, factory: sessionmaker[Session]
) -> None:
    cid = _pip_id(factory)
    with factory() as db:
        db.execute(delete(WorthRange).where(WorthRange.company_id == cid))
        db.commit()
    pip = _pip(signed_in)
    assert pip["price"]["amount"] == "5"  # the price is fresh and shown
    assert pip["mood"]["value"] == "masked"
    assert pip["mood"]["reason"] == "No worth guess yet"


def test_s405_ac8_one_price_no_move(
    signed_in: TestClient, factory: sessionmaker[Session]
) -> None:
    cid = _pip_id(factory)
    with factory() as db:
        today = db.scalars(select(PricePoint).where(PricePoint.company_id == cid)).one()
        db.add(
            PricePoint(
                company_id=cid,
                as_of=today.as_of - timedelta(days=1),
                value=Decimal("4.25"),
                currency=today.currency,
                source=today.source,
            )
        )
        db.commit()
        newest = today.as_of
    pip = _pip(signed_in)
    price = pip["price"]
    assert price["as_of"] == newest.isoformat() and price["amount"] == "5"
    assert set(price) == {"amount", "currency", "reason", "source", "as_of"}
    assert "4.25" not in json.dumps(pip)  # no earlier price anywhere in the tower
    assert not [k for k in pip if MOVE_KEYS.search(k)]
    assert not [k for k in price if MOVE_KEYS.search(k)]
    assert not MOVE_WORDS.search(json.dumps(price))


def _pip_in_usd(factory: sessionmaker[Session]) -> None:
    """PIP's price and statement in USD; the other 29 stay in COIN, so two price currencies appear."""
    cid = _pip_id(factory)
    with factory() as db:
        db.execute(
            update(PricePoint)
            .where(PricePoint.company_id == cid)
            .values(currency="USD")
        )
        db.execute(
            update(FinancialFact)
            .where(FinancialFact.company_id == cid, FinancialFact.currency.is_not(None))
            .values(currency="USD")
        )
        db.commit()


def _rate(factory: sessionmaker[Session], age_days: int, base: str = "USD") -> None:
    with factory() as db:
        db.add(
            FxRate(
                as_of=TOWN_DAY - timedelta(days=age_days),
                base=base,
                quote="NOK",
                rate=Decimal("10.9"),
                source="made-up rates",
                fetched_at=datetime(2026, 12, 1, 18, 30, tzinfo=UTC),
            )
        )
        db.commit()


def test_s405_ac13_one_currency_town_is_sized_with_no_rate(
    signed_in: TestClient,
) -> None:
    towers = signed_in.get("/api/world").json()["towers"]
    sized = [t for t in towers if t["size"]["value"] != "unknown"]
    assert sized  # COIN only, no stored rate: sized
    assert not any("exchange rate" in (t["size"].get("reason") or "") for t in towers)


def test_s405_ac13_two_currencies_rate_five_days_sizes_six_does_not(
    signed_in: TestClient, factory: sessionmaker[Session]
) -> None:
    _pip_in_usd(factory)
    none = _pip(signed_in)["size"]
    assert (none["value"], none["reason"]) == ("unknown", "no exchange rate for USD")
    _rate(factory, 6)
    six = _pip(signed_in)["size"]
    assert six["reason"] == "no exchange rate for USD"
    _rate(factory, 5)
    # two price currencies: the 29 COIN towers need a rate too, or only PIP is priced ("too few prices")
    _rate(factory, 0, "COIN")
    five = _pip(signed_in)["size"]
    assert five["value"] != "unknown" and five["reason"].startswith(
        "share of the priced total"
    )


def test_s405_ac13_rates_add_no_more_than_the_query_budget(
    signed_in: TestClient, factory: sessionmaker[Session]
) -> None:
    _pip_in_usd(factory)
    _rate(factory, 0)
    r = signed_in.get("/api/world")
    assert r.status_code == 200
    queries = int(r.headers["x-db-queries"])
    assert 1 <= queries <= 15, queries
