"""S901-T3: the session gate, the open list, health, and the 422 and 500 handlers. Criterion: S901-AC13.

TestClient on https://testserver, SQLite, a fixed clock, sessions made in code.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Callable, Iterator
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import open_routes
from app.auth.gate import require_owner
from app.main import create_app
from app.models import Base
from tests.auth_helpers import make_session, make_settings
from tests.route_walk import all_routes

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
COOKIE = "__Host-mm_session"
OPEN_PATHS = {"/health", "/ready", "/version", "/api/auth/login"}


class Body(BaseModel):
    count: int


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


@pytest.fixture()
def cfg():  # type: ignore[no-untyped-def]
    return make_settings()


@pytest.fixture()
def app(cfg, factory) -> FastAPI:  # type: ignore[no-untyped-def]
    application = create_app(cfg, lambda: NOW, db_factory=factory)

    def probe(_: object = Depends(require_owner)) -> dict[str, str]:
        return {"holding": "secret-holding"}

    def boom(_: object = Depends(require_owner)) -> None:
        raise ValueError("secret-detail-4711")

    def post_body(body: Body, _: object = Depends(require_owner)) -> dict[str, int]:
        return {"count": body.count}

    application.add_api_route("/api/_probe", probe, methods=["GET"])
    application.add_api_route("/api/_boom", boom, methods=["GET"])
    application.add_api_route("/api/_body", post_body, methods=["POST"])
    return application


@pytest.fixture()
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(
        app, base_url="https://testserver", raise_server_exceptions=False
    ) as c:
        yield c


@pytest.fixture()
def good_token(cfg, factory) -> str:  # type: ignore[no-untyped-def]
    with factory() as db:
        return make_session(db, cfg, now=NOW)


def _cookies(cfg, factory) -> dict[str, dict[str, str]]:  # type: ignore[no-untyped-def]
    with factory() as db:
        ended = make_session(
            db, cfg, now=NOW, created_at=NOW - timedelta(days=31), last_used_at=NOW
        )
        idle = make_session(
            db, cfg, now=NOW, created_at=NOW, last_used_at=NOW - timedelta(days=8)
        )
    return {
        "none": {},
        "ended": {COOKIE: ended},
        "idle": {COOKIE: idle},
        "made_up": {COOKIE: "made-up-token"},
        "empty": {COOKIE: ""},
    }


def _get_signed(client: TestClient, path: str, token: str):  # type: ignore[no-untyped-def]
    client.cookies.set(COOKIE, token)
    return client.get(path)


def _fill(path: str) -> str:
    if (
        path == "/api/genie/helper/{reading_id}"
    ):  # the helper's door takes an id's shape
        return f"/api/genie/helper/{uuid.UUID(int=1)}"
    return path.replace("{", "x").replace("}", "")


HELPER_PATHS = {"/api/genie/helper/next", _fill("/api/genie/helper/{reading_id}")}


def test_s901_ac13_route_walk(app: FastAPI, client: TestClient, cfg, factory) -> None:  # type: ignore[no-untyped-def]
    """Every route the app lists, every method, three kinds of bad cookie: 401 unless on the open list."""
    seen_open: set[str] = set()
    for route in all_routes(app.routes):
        methods = getattr(route, "methods", None) or {"GET"}
        path = _fill(getattr(route, "path", ""))
        for method in sorted(methods - {"HEAD", "OPTIONS"}):
            for name, jar in _cookies(cfg, factory).items():
                client.cookies.clear()
                for k, v in jar.items():
                    client.cookies.set(k, v)
                r = client.request(method, path)
                if path in OPEN_PATHS:
                    seen_open.add(path)
                    assert r.status_code != 401 or path == "/api/auth/login", (
                        path,
                        name,
                    )
                else:
                    assert r.status_code == 401, (method, path, name, r.status_code)
                    assert r.json() == {"detail": "Sign in first"}
                    assert r.headers["cache-control"] == "no-store"
                    assert "secret-holding" not in r.text
    # the docs pages are on the walk, and guarded
    paths = {getattr(r, "path", "") for r in all_routes(app.routes)}
    assert {"/api/docs", "/api/openapi.json"} <= paths
    assert {"/health", "/ready", "/version"} <= seen_open
    assert HELPER_PATHS <= {_fill(p) for p in paths}


def test_s901_ac13_a_session_does_not_open_the_helper_routes(
    app: FastAPI, client: TestClient, good_token: str
) -> None:
    client.cookies.set(COOKIE, good_token)
    walked = {
        _fill(getattr(r, "path", ""))
        for r in all_routes(app.routes)
        if getattr(r, "path", "").startswith("/api/genie/helper/")
    }
    assert walked == HELPER_PATHS  # exactly two, both walked
    for path in walked:
        r = client.post(path, json={"state": "ready", "model": "qwen3:14b"})
        assert (r.status_code, r.json()) == (401, {"detail": "Sign in first"}), path


def test_s901_ac13_the_helper_key_opens_only_the_helper_routes(factory) -> None:  # type: ignore[no-untyped-def]
    key = "k" * 40
    app = create_app(
        make_settings(genie_helper_key=key), lambda: NOW, db_factory=factory
    )
    with TestClient(app, base_url="https://testserver") as c:
        for route in all_routes(app.routes):
            path = _fill(getattr(route, "path", ""))
            if path in OPEN_PATHS or path in HELPER_PATHS:
                continue
            for method in sorted(
                (getattr(route, "methods", None) or {"GET"}) - {"HEAD", "OPTIONS"}
            ):
                r = c.request(method, path, headers={"X-Genie-Helper-Key": key})
                assert r.status_code == 401, (method, path, r.status_code)


def test_s901_ac13_open_list_is_exactly_the_agreed_one() -> None:
    assert set(open_routes.OPEN_PATHS) == OPEN_PATHS


def test_s901_ac13_unlisted_new_route_is_guarded(
    app: FastAPI, client: TestClient
) -> None:
    app.add_api_route("/api/sneaky", lambda: {"x": 1}, methods=["GET"])
    assert client.get("/api/sneaky").status_code == 401


def test_s901_ac13_unknown_401_never_304(client: TestClient, good_token: str) -> None:
    for path in ("/api/nope", "/nope.json", "/api/auth/me/../x", "/assets/gone.js"):
        for headers in (
            {},
            {"If-None-Match": "*"},
            {"If-Modified-Since": "Wed, 21 Oct 2026 07:28:00 GMT"},
        ):
            r = client.get(path, headers=headers)
            assert r.status_code == 401, (path, headers, r.status_code)
            assert r.json() == {"detail": "Sign in first"}
    # a page-less method on an unknown path is still 401, not 405
    assert client.delete("/whatever").status_code == 401


def test_s901_ac13_accept_star_401(client: TestClient) -> None:
    assert client.get("/", headers={"Accept": "*/*"}).status_code == 401
    assert client.get("/").status_code == 401  # httpx sends */* by default
    assert client.get("/", headers={"Accept": "application/json"}).status_code == 401


def test_s901_ac13_page_without_session_is_login_screen(client: TestClient) -> None:
    for path in ("/", "/anything/at/all", "/login.html"):
        r = client.get(path, headers={"Accept": "text/html,application/xhtml+xml"})
        assert r.status_code == 200
        assert r.headers["content-type"].startswith("text/html")
        assert r.headers["cache-control"] == "no-store"
        assert r.headers["vary"] == "Cookie"
        assert "secret-holding" not in r.text
    # outside pages: /api with Accept html is not a page
    assert client.get("/api/x", headers={"Accept": "text/html"}).status_code == 401
    # POST is not a page
    assert client.post("/", headers={"Accept": "text/html"}).status_code == 401


def test_s901_ac13_valid_session_passes(client: TestClient, good_token: str) -> None:
    r = _get_signed(client, "/api/_probe", good_token)
    assert r.status_code == 200
    assert r.json() == {"holding": "secret-holding"}


def test_s901_ac13_old_passphrase_tag_is_401(
    app: FastAPI, factory, good_token: str
) -> None:  # type: ignore[no-untyped-def]
    other = create_app(
        make_settings(
            owner_passphrase_hash="scrypt$16$8$1$" + "01" * 16 + "$" + "22" * 32
        ),
        lambda: NOW,
        db_factory=factory,
    )
    with TestClient(other, base_url="https://testserver") as c:
        assert c.get("/health").status_code == 200
        assert _get_signed(c, "/api/docs", good_token).status_code == 401


def test_s901_ac13_require_owner_alone_refuses(cfg, factory) -> None:  # type: ignore[no-untyped-def]
    """The dependency reads the gate's result: a route mounted outside the gate's view still refuses."""
    bare = FastAPI()
    bare.add_api_route("/p", lambda _=Depends(require_owner): {"x": 1}, methods=["GET"])
    with TestClient(bare) as c:
        assert c.get("/p").status_code == 401


def test_s901_ac13_ready_no_error_text(cfg, caplog: pytest.LogCaptureFixture) -> None:  # type: ignore[no-untyped-def]
    def broken() -> Session:
        raise RuntimeError("password=hunter2 host=db.internal")

    app = create_app(cfg, lambda: NOW, db_factory=broken)  # type: ignore[arg-type]
    with TestClient(app, base_url="https://testserver") as c:
        r = c.get("/ready")
    assert r.status_code == 503
    assert r.json() == {"status": "not ready"}
    assert "hunter2" not in r.text and "db.internal" not in r.text
    assert "hunter2" not in caplog.text


def test_s901_ac13_ready_needs_the_migration_head(
    cfg, factory, client: TestClient
) -> None:  # type: ignore[no-untyped-def]
    assert client.get("/ready").status_code == 503  # no alembic_version table
    from app.api.health import migration_head

    with factory() as db:
        db.execute(text("CREATE TABLE alembic_version (version_num VARCHAR(32))"))
        db.execute(text("INSERT INTO alembic_version VALUES ('0000')"))
        db.commit()
    assert client.get("/ready").status_code == 503  # behind the head
    with factory() as db:
        db.execute(
            text("UPDATE alembic_version SET version_num = :v"), {"v": migration_head()}
        )
        db.commit()
    r = client.get("/ready")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_s901_ac13_health_and_version_open(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "ok"}
    v = client.get("/version")
    assert v.status_code == 200
    assert set(v.json()) == {"commit"}


def test_s901_ac13_version_names_seven_chars(
    cfg, factory, monkeypatch: pytest.MonkeyPatch
) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setenv("RAILWAY_GIT_COMMIT_SHA", "abcdef0123456789")
    app = create_app(cfg, lambda: NOW, db_factory=factory)
    with TestClient(app, base_url="https://testserver") as c:
        assert c.get("/version").json() == {"commit": "abcdef0"}
    monkeypatch.delenv("RAILWAY_GIT_COMMIT_SHA")
    app = create_app(cfg, lambda: NOW, db_factory=factory)
    with TestClient(app, base_url="https://testserver") as c:
        assert c.get("/version").json() == {"commit": "unknown"}


def test_s901_ac13_422_echoes_no_input(client: TestClient, good_token: str) -> None:
    client.cookies.set(COOKIE, good_token)
    r = client.post("/api/_body", json={"count": "hunter2-not-a-number"})
    assert r.status_code == 422
    assert "hunter2" not in r.text
    assert r.json() == {"detail": "That request was not valid"}


def test_s901_ac13_500_hides_detail_and_logs_no_input(
    client: TestClient, good_token: str, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.DEBUG):
        client.cookies.set(COOKIE, good_token)
        r = client.get("/api/_boom?x=hunter2")
    assert r.status_code == 500
    assert r.json() == {"detail": "Something went wrong"}
    assert r.headers["cache-control"] == "no-store"
    assert "secret-detail-4711" not in r.text
    ours = "\n".join(
        rec.getMessage() for rec in caplog.records if rec.name.startswith("app")
    )
    assert (
        "Internal Server Error" not in ours and ours
    )  # we logged something, with the type only
    assert "hunter2" not in ours and "secret-detail-4711" not in ours


def test_s901_ac13_timing_headers_without_cross_origin(client: TestClient) -> None:
    r = client.get("/health")
    assert "server-timing" in r.headers
    assert "timing-allow-origin" not in r.headers


def test_s901_ac13_startup_refuses_bad_production(factory) -> None:  # type: ignore[no-untyped-def]
    with pytest.raises(SystemExit):
        create_app(make_settings(app_env=""), lambda: NOW, db_factory=factory)


# --- pure open-list classification -------------------------------------------------


@pytest.mark.parametrize(
    "method,path,accept,expected",
    [
        ("GET", "/health", None, "open"),
        ("GET", "/ready", "*/*", "open"),
        ("GET", "/version", None, "open"),
        ("POST", "/api/auth/login", None, "open"),
        ("GET", "/", "text/html", "page"),
        ("HEAD", "/x/y", "text/html,application/xhtml+xml", "page"),
        ("GET", "/", "*/*", "guarded"),
        ("GET", "/", None, "guarded"),
        ("POST", "/", "text/html", "guarded"),
        ("GET", "/api/x", "text/html", "guarded"),
        ("GET", "/api", "text/html", "guarded"),
        ("GET", "/api/docs", "text/html", "guarded"),
        ("GET", "/health/", None, "guarded"),
        ("GET", "/Health", None, "guarded"),
        ("POST", "/api/genie/helper/next", None, "helper"),
        ("POST", "/api/genie/helper/" + str(uuid.UUID(int=1)), None, "helper"),
        ("GET", "/api/genie/helper/next", None, "guarded"),
        ("POST", "/api/genie/helper/next/", None, "guarded"),
        ("POST", "/api/genie/helper/next\n", None, "guarded"),
        ("POST", "/api/genie/helper/abc", None, "guarded"),
        ("POST", "/api/genie/helper", None, "guarded"),
        ("POST", "/api/genie/wishes", None, "guarded"),
    ],
)
def test_s901_ac13_classify(
    method: str, path: str, accept: str | None, expected: str
) -> None:
    assert open_routes.classify(method, path, accept, assets_dir=None) == expected


def test_s901_ac13_static_only_real_files_inside_assets(tmp_path: Path) -> None:
    assets = tmp_path / "assets"
    assets.mkdir()
    (assets / "a.js").write_text("x")
    (tmp_path / "index.html").write_text("x")
    (assets / "sub").mkdir()
    c: Callable[[str], str] = lambda p: open_routes.classify(
        "GET", p, None, assets_dir=assets
    )
    assert c("/assets/a.js") == "open"
    assert c("/assets/missing.js") == "guarded"
    assert c("/assets/sub") == "guarded"  # a directory
    assert c("/assets/") == "guarded"
    assert c("/assets/../index.html") == "guarded"
    assert c("/assets/%2e%2e/index.html") == "guarded"
    assert c("/assets/..%2findex.html") == "guarded"
    assert c("/assets/a.js\x00") == "guarded"
    assert c("/index.html") == "guarded"
    assert (
        open_routes.classify("POST", "/assets/a.js", None, assets_dir=assets)
        == "guarded"
    )
