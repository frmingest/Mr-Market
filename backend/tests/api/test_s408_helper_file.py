"""S408-T11: tools/genie_helper.py against a fake Ollama and the real door. Criteria: S408-AC3, AC9, AC10.

The fake Ollama is a real HTTP server on loopback; the app is the real one, reached in code through the
helper's `opener`. Nothing sleeps: clocks and waits are injected. Keys are built from repetition.
"""

from __future__ import annotations

import ast
import importlib.util
import io
import json
import logging
import ssl
import sys
import threading
import urllib.error
import urllib.request
from collections.abc import Callable, Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import pytest

from app.records import genie
from tests.api.test_s404_holdings_route import Town
from tests.api.test_s408_helper import (
    KEY,
    LINE,
    MODEL,
    NAME,
    WRONG,
    ask,
    good,
    held,
    rows,
    town,
)

PATH = Path(__file__).resolve().parents[3] / "tools/genie_helper.py"
APP = "https://testserver"
QUESTION = "A made-up question about made-up figures."
WISH = "0" * 8 + "-0000-0000-0000-" + "0" * 12


def load() -> Any:
    spec = importlib.util.spec_from_file_location("genie_helper", PATH)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


gh = load()


# --- the fake Ollama ---


class Fake:
    """Answers /api/tags and /api/chat as set; keeps what it was asked."""

    def __init__(self) -> None:
        self.asked: list[tuple[str, str, bytes]] = []
        self.tags: Any = {"models": [{"name": MODEL, "model": MODEL}]}
        self.chat: Any = chat_body(good())
        self.status = {"/api/tags": 200, "/api/chat": 200}
        self.location: str | None = None
        self.hold: threading.Event | None = None  # the chat waits for it
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_: object) -> None:
                pass

            def _serve(self) -> None:
                size = int(self.headers.get("Content-Length") or 0)
                fake.asked.append((self.command, self.path, self.rfile.read(size)))
                if self.path == "/api/chat" and fake.hold is not None:
                    fake.hold.wait(10)
                said = fake.tags if self.path == "/api/tags" else fake.chat
                data = said if isinstance(said, bytes) else json.dumps(said).encode()
                try:
                    self.send_response(fake.status.get(self.path, 404))
                    if fake.location:
                        self.send_header("Location", fake.location)
                    self.send_header("Content-Length", str(len(data)))
                    self.end_headers()
                    self.wfile.write(data)
                except OSError:
                    pass  # the helper hung up

            do_GET = do_POST = _serve

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.server.daemon_threads = True
        self.port = self.server.server_address[1]
        threading.Thread(
            target=self.server.serve_forever, args=(0.01,), daemon=True
        ).start()

    def paths(self) -> list[str]:
        return [path for _, path, _ in self.asked]

    def chats(self) -> list[dict[str, Any]]:
        return [json.loads(b) for _, path, b in self.asked if path == "/api/chat"]

    def close(self) -> None:
        if self.hold:
            self.hold.set()
        self.server.shutdown()
        self.server.server_close()


def chat_body(content: str, **more: object) -> dict[str, Any]:
    message = {"role": "assistant", "content": content}
    return {"model": MODEL, "message": message, "done_reason": "stop", **more}


@pytest.fixture()
def fake() -> Iterator[Fake]:
    server = Fake()
    yield server
    server.close()


# --- the app, fake or real ---


class Reply(io.BytesIO):
    def __init__(self, status: int, body: bytes) -> None:
        super().__init__(body)
        self.status = status


class Door:
    """Stands where the helper's opener stands. `answers` are (status, body) or an exception, in order."""

    def __init__(self, *answers: Any, then: Any = (204, b"")) -> None:
        self.answers = list(answers)
        self.then = then
        self.sent: list[tuple[str, dict[str, Any]]] = []
        self.on_sent: Callable[[str, dict[str, Any]], None] | None = None

    def open(self, request: urllib.request.Request, timeout: float) -> Reply:
        assert request.full_url.startswith(APP + "/") and timeout <= 60
        assert request.get_method() == "POST"
        assert request.get_header("X-genie-helper-key") == KEY
        path = urlsplit(request.full_url).path
        body = json.loads(request.data)  # type: ignore[arg-type]
        self.sent.append((path, body))
        if self.on_sent:
            self.on_sent(path, body)
        if body == {"state": "busy", "model": MODEL}:
            return Reply(204, b"")
        answer = self.answers.pop(0) if self.answers else self.then
        if isinstance(answer, BaseException):
            raise answer
        status, data = answer
        if status >= 300:
            raise urllib.error.HTTPError(
                request.full_url,
                status,
                "no",
                {},  # type: ignore[arg-type]
                io.BytesIO(data),
            )
        return Reply(status, data)


class Real:
    """The same place, served by the real app."""

    def __init__(self, t: Town) -> None:
        self.t = t
        self.sent: list[tuple[str, dict[str, Any]]] = []
        self.statuses: list[int] = []

    def open(self, request: urllib.request.Request, timeout: float) -> Reply:
        path = urlsplit(request.full_url).path
        self.sent.append((path, json.loads(request.data)))  # type: ignore[arg-type]
        r = self.t.client.post(
            path,
            content=request.data,
            headers=dict(request.header_items()),
        )
        self.statuses.append(r.status_code)
        if r.status_code >= 300:
            raise urllib.error.HTTPError(
                request.full_url,
                r.status_code,
                "no",
                {},  # type: ignore[arg-type]
                io.BytesIO(r.content),
            )
        return Reply(r.status_code, r.content)


def wish(**change: object) -> tuple[int, bytes]:
    body = {
        "id": WISH,
        "messages": [{"role": "user", "content": QUESTION}],
        "schema": {"type": "object"},
        **change,
    }
    return 200, json.dumps(body).encode()


class Run:
    def __init__(
        self,
        fake: Fake,
        door: Any,
        *,
        key: str = KEY,
        clock: Callable[[], float] | None = None,
        beat: Callable[[threading.Event, float], bool] | None = None,
    ) -> None:
        self.said: list[str] = []
        self.waits: list[float] = []
        more: dict[str, Any] = {} if clock is None else {"clock": clock}
        ollama = gh.Ollama("127.0.0.1", fake.port, slice_seconds=0.001, **more)
        self.helper = gh.Helper(
            gh.AppLink(APP, key, opener=door),
            ollama,
            MODEL,
            say=self.said.append,
            wait=self.waits.append,
            beat_wait=beat or (lambda stop, seconds: stop.wait(10)),
        )

    def cycle(self) -> float:
        return float(self.helper.cycle())

    @property
    def text(self) -> str:
        return "\n".join(self.said)


def handed(door: Any) -> list[dict[str, Any]]:
    return [body for path, body in door.sent if not path.endswith("/next")]


def states(door: Any) -> list[str]:
    return [body["state"] for path, body in door.sent if path.endswith("/next")]


def env(**change: str | None) -> dict[str, str]:
    said: dict[str, str | None] = {
        "GENIE_APP_URL": APP,
        "GENIE_HELPER_KEY": KEY,
        **change,
    }
    return {k: v for k, v in said.items() if v is not None}


# --- AC3: the helper stays home, hostile cases first ---


def _ollama_address(_: Fake, __: pytest.MonkeyPatch) -> None:
    for bad in (
        "http://example.com:11434",
        "http://192.168.1.10:11434",
        "http://0.0.0.0:11434",
        "http://[::]:11434",
        "http://2130706433:11434",
        "http://0x7f000001:11434",
        "http://127.1:11434",
        "http://127.0.0.1.evil.example:11434",
        "http://localhost.evil.example:11434",
        "http://127.0.0.1@evil.example:11434",
        "http://evil.example@127.0.0.1:11434",
        "http://evil.example\\@127.0.0.1:11434",
        "http://[::ffff:8.8.8.8]:11434",
        "http://127.0.0.1:11434/elsewhere",
        "http://127.0.0.1:11434?to=x",
        "https://127.0.0.1:11434",
        "http://127.0.0.1:99999",
        "http://127.0.0.1 :11434",
        "127.0.0.1:11434",
    ):
        with pytest.raises(gh.SettingsError) as refused:
            gh.load_settings(env(GENIE_OLLAMA_URL=bad))
        assert "evil" not in str(refused.value)
    for fine, host in (
        (None, "127.0.0.1"),
        ("http://127.0.0.1:11434/", "127.0.0.1"),
        ("http://127.9.8.7:11434", "127.9.8.7"),
        ("http://[::1]:11434", "::1"),
    ):
        said = gh.load_settings(env(GENIE_OLLAMA_URL=fine))
        assert (said.ollama_host, said.ollama_port) == (host, 11434), fine


def _localhost(_: Fake, __: pytest.MonkeyPatch) -> None:
    where = env(GENIE_OLLAMA_URL="http://localhost:11434")

    def resolves(*ips: str) -> Callable[..., list[Any]]:
        return lambda *a, **k: [(0, 0, 0, "", (ip, 11434)) for ip in ips]

    said = gh.load_settings(where, resolve=resolves("::1", "127.0.0.1"))
    assert said.ollama_host == "127.0.0.1"  # the address is used, not the name
    for ips in (("127.0.0.1", "10.0.0.5"), ("10.0.0.5",), ()):
        with pytest.raises(gh.SettingsError):
            gh.load_settings(where, resolve=resolves(*ips))


def _app_address(_: Fake, __: pytest.MonkeyPatch) -> None:
    for bad in (
        "http://game.example",
        "http://127.0.0.1:8000",
        "ftp://game.example",
        "game.example",
        "https://",
        "https://someone@game.example",
        "https://game.example?x=1",
        "https://game.example#x",
        "https://game.example/under",
        "https://game.example:port",
        "https://game.exa mple",
        None,
        "",
    ):
        with pytest.raises(gh.SettingsError):
            gh.load_settings(env(GENIE_APP_URL=bad))
    said = gh.load_settings(env(GENIE_APP_URL="https://game.example/"))
    assert said.app_url == "https://game.example"


def _key_and_model(_: Fake, __: pytest.MonkeyPatch) -> None:
    for bad in (None, "", "k" * 31, "k" * 20 + "\n" + "k" * 20, "é" * 40):
        with pytest.raises(gh.SettingsError) as refused:
            gh.load_settings(env(GENIE_HELPER_KEY=bad))
        assert "kkkk" not in str(refused.value)
    assert gh.load_settings(env(GENIE_HELPER_KEY=KEY + "\r\n")).key == KEY
    assert gh.load_settings(env()).model == MODEL
    assert KEY not in repr(gh.load_settings(env()))
    for name in ("gpt-oss:120b-cloud", "kimi-k2:cloud", "qwen3:CLOUD", "xcloud"):
        with pytest.raises(gh.SettingsError, match="cloud"):
            gh.load_settings(env(GENIE_OLLAMA_MODEL=name))
    for name in (MODEL, "llama3", "evil.example/x", "a/b", "q" * 81, "qwen3 14b"):
        try:
            gh.load_settings(env(GENIE_OLLAMA_MODEL=name))
            fits = True
        except gh.SettingsError:
            fits = False
        assert fits is genie.fits_model(name), name  # the door's own rule


def _remote_model(fake: Fake, _: pytest.MonkeyPatch) -> None:
    """A local name can stand for a model that runs elsewhere (Ollama's api/types.go)."""
    for field in ("remote_host", "remote_model"):
        fake.tags = {"models": [{"name": MODEL, field: "https://ollama.example"}]}
        door = Door()
        run = Run(fake, door)
        run.cycle()
        assert states(door) == ["no_model"]
        assert "somewhere else" in run.text and "ollama.example" not in run.text
    # even if the door hands out a wish to a helper that did not ask for one
    door = Door(wish())
    Run(fake, door).cycle()
    assert "/api/chat" not in fake.paths() and handed(door) == []


def _turned_remote(fake: Fake, _: pytest.MonkeyPatch) -> None:
    """Looked up again before every question."""
    door = Door(wish())

    def change(path: str, body: dict[str, Any]) -> None:
        if body.get("state") == "ready":
            fake.tags = {"models": [{"name": MODEL, "remote_host": "x"}]}

    door.on_sent = change
    Run(fake, door).cycle()
    assert "/api/chat" not in fake.paths()
    assert handed(door) == [{"failed": "ollama_failed"}]


def _remote_answer(fake: Fake, _: pytest.MonkeyPatch) -> None:
    for field in ("remote_host", "remote_model"):
        fake.chat = chat_body(good(), **{field: "x"})
        door = Door(wish())
        Run(fake, door).cycle()
        assert handed(door) == [{"failed": "ollama_failed"}], field


def _no_proxy(fake: Fake, patch: pytest.MonkeyPatch) -> None:
    for name in ("http_proxy", "HTTP_PROXY", "all_proxy", "ALL_PROXY"):
        patch.setenv(name, "http://192.0.2.1:9")
    patch.delenv("no_proxy", raising=False)
    patch.delenv("NO_PROXY", raising=False)
    door = Door(wish())
    Run(fake, door).cycle()
    assert handed(door) == [{"answer": good()}]


def _ollama_redirect(fake: Fake, _: pytest.MonkeyPatch) -> None:
    other = Fake()
    try:
        fake.location = f"http://127.0.0.1:{other.port}/api/tags"
        fake.status["/api/tags"] = 302
        door = Door()
        Run(fake, door).cycle()
        assert states(door) == ["no_ollama"] and other.asked == []
        fake.status = {"/api/tags": 200, "/api/chat": 307}
        door = Door(wish())
        Run(fake, door).cycle()
        assert handed(door) == [{"failed": "ollama_failed"}] and other.asked == []
    finally:
        other.close()


def _app_redirect(fake: Fake, patch: pytest.MonkeyPatch) -> None:
    """The real opener, in code against loopback: nothing in the environment weakens it."""
    patch.setenv("no_proxy", "127.0.0.1")
    other = Fake()
    try:
        fake.location = f"http://127.0.0.1:{other.port}/api/tags"
        for status in (301, 302, 303, 307, 308):
            fake.status["/api/tags"] = status
            with pytest.raises(urllib.error.HTTPError) as stopped:
                gh.app_opener().open(
                    urllib.request.Request(
                        f"http://127.0.0.1:{fake.port}/api/tags",
                        data=b"{}",
                        headers={gh.KEY_HEADER: KEY},
                    ),
                    timeout=5,
                )
            assert stopped.value.code == status
        assert other.asked == []
    finally:
        other.close()


def _tls(_: Fake, __: pytest.MonkeyPatch) -> None:
    contexts = [
        vars(h)["_context"]
        for h in gh.app_opener().handlers
        if isinstance(h, urllib.request.HTTPSHandler)
    ]
    assert len(contexts) == 1
    assert contexts[0].verify_mode == ssl.CERT_REQUIRED and contexts[0].check_hostname


def _only_the_question(fake: Fake, _: pytest.MonkeyPatch) -> None:
    """The real door, one wish asked in the database, one turn of the helper, a reading stored."""
    t, _app = town()
    with t.client:
        company = held(t)[0]
        ask(t, company)
        door = Real(t)
        run = Run(fake, door)
        assert run.cycle() == 30
    assert door.statuses == [200, 204]
    (row,) = rows(t)
    assert (row.state, row.model, row.left_out) == ("ready", MODEL, 0)
    assert row.lines
    assert row.lines["strong"] == [{"text": LINE, "facts": [1]}]
    (sent,) = fake.chats()
    assert set(sent) == {"model", "messages", "stream", "format", "think", "options"}
    assert (sent["model"], sent["stream"], sent["think"]) == (MODEL, False, False)
    assert sent["options"] == {
        "num_ctx": 16384,
        "num_predict": 4000,
        "temperature": 0,
    }
    assert sent["format"]["required"] == ["strong", "weak", "missing", "ask_next"]
    assert [m["role"] for m in sent["messages"]] == ["system", "user"]
    assert "Operating profit" in sent["messages"][1]["content"]
    assert NAME not in json.dumps(sent)
    assert fake.paths().index("/api/tags") < fake.paths().index("/api/chat")


def _says_nothing_private(fake: Fake, _: pytest.MonkeyPatch) -> None:
    fake.chat = chat_body(good("Planted words here."))
    door = Door(wish(), (500, b"boom"), RuntimeError(f"{KEY} {QUESTION}"))
    run = Run(fake, door)
    run.cycle()
    fake.chat = f"{KEY} {QUESTION}".encode()
    door.answers = [wish()]
    run.cycle()
    assert len(run.said) >= 4
    for secret in (KEY, "kkkk", QUESTION, "Planted", WISH, APP, "testserver"):
        assert secret not in run.text, secret


def _standard_library_only(_: Fake, __: pytest.MonkeyPatch) -> None:
    source = PATH.read_text(encoding="utf-8")
    tree = ast.parse(source, feature_version=(3, 10))
    names: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            names |= {a.name.split(".")[0] for a in node.names}
        if isinstance(node, ast.ImportFrom):
            assert node.level == 0 and node.module
            names.add(node.module.split(".")[0])
    assert names <= set(sys.stdlib_module_names) | {"__future__"}, names
    assert "UTC" not in source  # datetime.UTC is 3.11
    assert "sys.argv" not in source and "argparse" not in source
    assert "OLLAMA_NO_CLOUD=1" in (ast.get_docstring(tree) or "")


def _settings_stop_the_start(_: Fake, __: pytest.MonkeyPatch) -> None:
    said: list[str] = []
    assert gh.main(env(GENIE_APP_URL="http://game.example"), say=said.append) == 2
    assert "https" in " ".join(said) and "game.example" not in " ".join(said)


HOME = {
    f.__name__.lstrip("_"): f
    for f in (
        _ollama_address,
        _localhost,
        _app_address,
        _key_and_model,
        _remote_model,
        _turned_remote,
        _remote_answer,
        _no_proxy,
        _ollama_redirect,
        _app_redirect,
        _tls,
        _only_the_question,
        _says_nothing_private,
        _standard_library_only,
        _settings_stop_the_start,
    )
}


@pytest.mark.parametrize("case", HOME)
def test_s408_ac3_helper_stays_home(
    case: str, fake: Fake, monkeypatch: pytest.MonkeyPatch
) -> None:
    HOME[case](fake, monkeypatch)


# --- AC9: what the helper says it is, and staying up ---


@pytest.mark.parametrize(
    "tags,status,state,word",
    [
        ({"models": [{"name": MODEL}]}, 200, "ready", "Ready"),
        ({"models": [{"model": MODEL}]}, 200, "ready", "Ready"),
        ({"models": [{"name": "qwen3:8b"}]}, 200, "no_model", "model is missing"),
        ({"models": []}, 200, "no_model", "model is missing"),
        ({"models": None}, 200, "no_model", "model is missing"),
        ({"models": []}, 500, "no_ollama", "Ollama is not running"),
        (b"not json", 200, "no_ollama", "Ollama is not running"),
        (b"[" * 100_000, 200, "no_ollama", "Ollama is not running"),
    ],
)
def test_s408_ac9_what_it_reports(
    fake: Fake, tags: Any, status: int, state: str, word: str
) -> None:
    fake.tags, fake.status["/api/tags"] = tags, status
    door = Door()
    run = Run(fake, door)
    assert [run.cycle(), run.cycle()] == [30, 30]
    assert door.sent[0] == ("/api/genie/helper/next", {"state": state, "model": MODEL})
    assert len(run.said) == 1 and word in run.text  # said once, not every half minute
    assert "/api/chat" not in fake.paths()


def test_s408_ac9_no_ollama_at_all() -> None:
    gone = Fake()
    gone.close()
    door = Door()
    Run(gone, door).cycle()
    assert states(door) == ["no_ollama"]


def test_s408_ac9_busy_while_ollama_works(fake: Fake) -> None:
    fake.hold = threading.Event()
    beats: list[float] = []

    def beat(stop: threading.Event, seconds: float) -> bool:
        if len(beats) < 3:
            beats.append(seconds)
            return False
        assert fake.hold
        fake.hold.set()  # three reports are out: now Ollama may answer
        return stop.wait(10)

    door = Door(wish())
    Run(fake, door, beat=beat).cycle()
    assert beats == [30, 30, 30]
    assert states(door) == ["ready", "busy", "busy", "busy"]
    assert handed(door) == [{"answer": good()}]


def test_s408_ac9_a_wrong_key_is_said_and_it_waits_longer(fake: Fake) -> None:
    t, app = town(WRONG)
    door = Real(t)
    run = Run(fake, door)
    assert run.cycle() >= 300
    assert door.statuses == [401]
    assert "the key is not the same" in run.text
    assert app.state.helper_word.last is None


@pytest.mark.parametrize(
    "answer,word",
    [
        (urllib.error.URLError("refused"), "cannot be reached"),
        (ConnectionResetError(), "cannot be reached"),
        (urllib.error.URLError(ssl.SSLCertVerificationError()), "certificate"),
        ((500, b""), "cannot be reached"),
        ((302, b""), "cannot be reached"),
        ((403, b""), "sample town"),
        (RuntimeError("x"), "RuntimeError"),
        ((200, b"not json"), "cannot be used"),
        ((200, b"x" * 2_000_000), "cannot be used"),
        ((200, json.dumps({"id": "../../auth/login"}).encode()), "cannot be used"),
    ],
)
def test_s408_ac9_a_bad_app_never_ends_the_loop(
    fake: Fake, answer: Any, word: str
) -> None:
    door = Door(answer)
    run = Run(fake, door)
    assert run.cycle() == 30
    assert word in run.text and handed(door) == []
    assert run.cycle() == 30 and states(door) == ["ready", "ready"]


def test_s408_ac9_ctrl_c_ends_cleanly() -> None:
    def interrupted(seconds: float) -> None:
        raise KeyboardInterrupt

    said: list[str] = []
    gone = Fake()
    gone.close()
    code = gh.main(
        env(GENIE_OLLAMA_URL=f"http://127.0.0.1:{gone.port}"),
        say=said.append,
        wait=interrupted,
        opener=Door(),
    )
    assert code == 0 and said[-1] == "Stopped."


# --- AC10: when it fails ---


@pytest.mark.parametrize(
    "chat,status,code",
    [
        (chat_body(good(), done_reason="length"), 200, "cut_short"),
        (chat_body(good(), done_reason=None), 200, "cut_short"),
        ({"error": "model runner stopped"}, 200, "ollama_failed"),
        ({"error": "no memory"}, 500, "ollama_failed"),
        (chat_body(good()), 404, "ollama_failed"),
        (b"<html>", 200, "ollama_failed"),
        (b"[1]", 200, "ollama_failed"),
        ({"done_reason": "stop", "message": {}}, 200, "bad_shape"),
        (b" " * 2_000_000, 200, "bad_shape"),
        (chat_body("x" * 70_000), 200, "bad_shape"),
    ],
)
def test_s408_ac10_each_failure(fake: Fake, chat: Any, status: int, code: str) -> None:
    fake.chat, fake.status["/api/chat"] = chat, status
    door = Door(wish())
    run = Run(fake, door)
    assert run.cycle() == 30
    assert handed(door) == [{"failed": code}]


def test_s408_ac10_over_twenty_five_minutes(fake: Fake) -> None:
    fake.hold = threading.Event()  # never set: Ollama does not answer
    now = [0.0]

    def clock() -> float:
        now[0] += 400  # also what a computer's sleep looks like
        return now[0]

    door = Door(wish())
    Run(fake, door, clock=clock).cycle()
    assert handed(door) == [{"failed": "timeout"}]
    assert 25 * 60 <= now[0] <= 25 * 60 + 800


@pytest.mark.parametrize(
    "change", [{"messages": []}, {"messages": "x"}, {"schema": None}]
)
def test_s408_ac10_a_wish_of_another_shape(
    fake: Fake, change: dict[str, object]
) -> None:
    door = Door(wish(**change))
    Run(fake, door).cycle()
    assert handed(door) == [{"failed": "bad_shape"}] and "/api/chat" not in fake.paths()


def test_s408_ac10_too_big_at_the_door(fake: Fake) -> None:
    door = Door(wish(), (413, b""))
    Run(fake, door).cycle()
    assert handed(door) == [{"answer": good()}, {"failed": "bad_shape"}]


def test_s408_ac10_the_app_is_away_while_handing_in(fake: Fake) -> None:
    away = urllib.error.URLError("x")
    door = Door(wish(), away, (503, b""), away)
    run = Run(fake, door)
    assert run.cycle() == 30
    assert handed(door) == [{"answer": good()}] * 4
    assert run.waits == [5, 10, 20]
    assert "Handed in" in run.text


def test_s408_ac10_it_gives_up_handing_in_and_goes_on(fake: Fake) -> None:
    door = Door(wish(), then=urllib.error.URLError("x"))
    run = Run(fake, door)
    assert run.cycle() == 30
    assert run.waits == sorted(run.waits) and 5 * 60 <= sum(run.waits) <= 30 * 60
    assert len(handed(door)) == len(run.waits) + 1


@pytest.mark.parametrize("status", [401, 409])
def test_s408_ac10_an_answer_not_wanted_is_dropped(fake: Fake, status: int) -> None:
    door = Door(wish(), (status, b""))
    run = Run(fake, door)
    run.cycle()
    assert len(handed(door)) == 1 and run.waits == []
    assert ("key" if status == 401 else "no longer waits") in run.text


@pytest.mark.parametrize(
    "chat,state,reason",
    [
        (chat_body(good(), done_reason="length"), "failed", "cut_short"),
        (chat_body("Orders: buy."), "failed", "bad_shape"),
        (chat_body("x" * 70_000), "failed", "bad_shape"),
    ],
)
def test_s408_ac10_through_the_real_door(
    fake: Fake,
    chat: Any,
    state: str,
    reason: str,
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.DEBUG)
    fake.chat = chat
    t, _ = town()
    with t.client:
        ask(t, held(t)[0])
        Run(fake, Real(t)).cycle()
    (row,) = rows(t)
    assert (row.state, row.reason) == (state, reason)
