"""S402-T2: sample mode behind S401's seam. Criteria: S402-AC1, S402-AC2.

TestClient on https://testserver, in-memory SQLite (tables, no town rows), a fixed clock, a session made in
code, sockets blocked. Sample mode is the one setting `sample_mode`; the sample answer must come from the file.
"""

from __future__ import annotations

import ast
import socket
from collections.abc import Iterator
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config.auth_settings import AuthSettings
from app.main import create_app
from app.models import Base
from app.world.sample_town import load_sample_town
from app.world.sources import RealSource, SampleSource, get_world_source
from tests.auth_helpers import make_session, make_settings

NOW = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
COOKIE = "__Host-mm_session"
APP_DIR = Path(__file__).resolve().parents[2] / "app"
KEYS = {"rules_version", "as_of", "mode", "places", "towers", "note"}

# Written by hand from the town file's facts, not from the builder's code: 8 of the 30 have no size.
EXPECTED_NOTE_V1 = (
    "8 of 30 companies have no size yet: price is older than 5 days (3), "
    "no statement stored (2), no price stored (3)."
)


@pytest.fixture(autouse=True)
def no_outside_call(monkeypatch: pytest.MonkeyPatch) -> None:
    def refuse(*_a: object, **_k: object) -> None:
        raise AssertionError("an outside call was made")

    monkeypatch.setattr(socket.socket, "connect", refuse)
    monkeypatch.setattr(socket, "create_connection", refuse)
    monkeypatch.delenv("SAMPLE_MODE", raising=False)


@pytest.fixture()
def factory() -> sessionmaker[Session]:
    engine = create_engine(
        "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)


def client_for(
    cfg: AuthSettings, factory: sessionmaker[Session]
) -> Iterator[TestClient]:
    app = create_app(cfg, lambda: NOW, db_factory=factory)
    with TestClient(
        app, base_url="https://testserver", raise_server_exceptions=False
    ) as c:
        with factory() as db:
            c.cookies.set(COOKIE, make_session(db, cfg, now=NOW))
        yield c


@pytest.fixture()
def sample_client(factory: sessionmaker[Session]) -> Iterator[TestClient]:
    yield from client_for(make_settings(sample_mode=True), factory)


@pytest.fixture()
def real_client(factory: sessionmaker[Session]) -> Iterator[TestClient]:
    yield from client_for(make_settings(), factory)


def test_s402_ac1_sample_answer_shape_mode_asof_places(
    sample_client: TestClient,
) -> None:
    town = load_sample_town()
    r = sample_client.get("/api/world")
    assert r.status_code == 200
    body = r.json()
    assert set(body) == KEYS
    assert body["mode"] == "sample"
    assert body["as_of"] == town.as_of.isoformat() == "2026-12-01"
    assert len(body["towers"]) == 30
    later = [p for p in body["places"] if p["state"] == "later"]
    assert {p["id"]: p["reason"] for p in later} == town.places_later
    assert [p["id"] for p in body["places"]][:3] == [
        "practice_yard",
        "courtyard",
        "holding_lands",
    ]
    assert "etag" in r.headers


def test_s402_ac1_sample_answer_note_is_computed(sample_client: TestClient) -> None:
    body = sample_client.get("/api/world").json()
    assert body["note"] == EXPECTED_NOTE_V1
    again = sample_client.get("/api/world")
    assert again.json() == body  # the same town every time, whatever the request clock


def test_s402_ac1_sample_answer_reads_no_stored_row(
    sample_client: TestClient, factory: sessionmaker[Session]
) -> None:
    """The stores hold no town, and the answer still has thirty towers: it came from the file."""
    assert len(sample_client.get("/api/world").json()["towers"]) == 30


def test_s402_ac2_unset_is_real_in_test_dev_production(
    real_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    for env in ("test", "development", "production", ""):
        assert AuthSettings(_env_file=None, app_env=env).sample_mode is False  # type: ignore[call-arg]
        cfg = make_settings(app_env=env)
        request = SimpleNamespace(
            app=SimpleNamespace(
                state=SimpleNamespace(
                    cfg=cfg, db_factory=lambda: Session(create_engine("sqlite://"))
                )
            )
        )
        gen = get_world_source(request)  # type: ignore[arg-type]
        source = next(gen)
        assert isinstance(source, RealSource)
        assert not isinstance(source, SampleSource)
        gen.close()
    body = real_client.get("/api/world").json()
    assert body["mode"] == "real"
    assert body["towers"] == []


def test_s402_ac2_no_route_turns_it_on(
    real_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    probes = {"sample_mode": "true", "SAMPLE_MODE": "true", "mode": "sample"}
    headers = {"X-Sample-Mode": "true", "X-Mode": "sample"}
    for method in ("get", "post", "put", "patch", "delete"):
        for path in ("/api/world", "/api/health", "/api/auth/me", "/"):
            real_client.request(method, path, params=probes, headers=headers)
            real_client.request(method, path, json=probes, headers=headers)
        # a write that used to be refused or accepted must not flip the mode either
        real_client.request(method, "/api/world/sample", params=probes)
    cfg_after = real_client.app.state.cfg  # type: ignore[attr-defined]
    assert cfg_after.sample_mode is False
    body = real_client.get("/api/world").json()
    assert body["mode"] == "real"
    assert body["towers"] == []


def test_s402_ac2_production_with_sample_refuses_to_start(
    factory: sessionmaker[Session], capsys: pytest.CaptureFixture[str]
) -> None:
    with pytest.raises(SystemExit):
        create_app(
            make_settings(app_env="production", sample_mode=True), db_factory=factory
        )
    assert "SAMPLE_MODE" in capsys.readouterr().err


def _sets_sample_mode(tree: ast.AST) -> list[int]:
    """Lines that write the setting: an assignment, a keyword, setattr, or an environ store."""
    lines: list[int] = []
    for node in ast.walk(tree):
        targets: list[ast.expr] = []
        if isinstance(node, ast.Assign):
            targets = list(node.targets)
        elif isinstance(node, (ast.AugAssign, ast.AnnAssign)):
            targets = [node.target]
        for t in targets:
            name = t.attr if isinstance(t, ast.Attribute) else getattr(t, "id", "")
            if str(name).lower() == "sample_mode":
                lines.append(node.lineno)
            if (
                isinstance(t, ast.Subscript)
                and "SAMPLE_MODE" in ast.dump(t.slice).upper()
            ):
                lines.append(node.lineno)
        if isinstance(node, ast.Call):
            if any((k.arg or "").lower() == "sample_mode" for k in node.keywords):
                lines.append(node.lineno)
            func = getattr(node.func, "id", getattr(node.func, "attr", ""))
            if func in {"setattr", "putenv", "setdefault", "update"} and any(
                isinstance(a, ast.Constant)
                and isinstance(a.value, str)
                and a.value.upper() == "SAMPLE_MODE"
                for a in node.args
            ):
                lines.append(node.lineno)
    return lines


def test_s402_ac2_only_settings_set_sample_mode() -> None:
    offenders: list[str] = []
    seen_setting = False
    for path in sorted(APP_DIR.rglob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        rel = path.relative_to(APP_DIR).as_posix()
        if rel == "config/auth_settings.py":
            seen_setting = "sample_mode" in ast.dump(tree)
            continue
        offenders += [f"{rel}:{n}" for n in _sets_sample_mode(tree)]
    assert seen_setting
    assert offenders == []


def test_s402_ac2_scan_catches_a_setter() -> None:
    """The scan has teeth: each way of setting the mode is found in a broken copy."""
    for bad in (
        "cfg.sample_mode = True",
        "x = Settings(sample_mode=True)",
        "os.environ['SAMPLE_MODE'] = '1'",
        "setattr(cfg, 'SAMPLE_MODE', 1)",
    ):
        assert _sets_sample_mode(ast.parse(bad)), bad
    assert _sets_sample_mode(ast.parse("if cfg.sample_mode:\n    pass")) == []
