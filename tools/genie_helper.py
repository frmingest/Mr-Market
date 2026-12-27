#!/usr/bin/env python3
"""The Genie helper (S408): takes a wish from the app to Ollama on this computer, and hands back the answer.

One file, Python 3.10 or newer, standard library only, Windows and Linux. Run it with `python genie_helper.py`;
Ctrl+C stops it. It opens no port: it calls out to the app every 30 seconds.

Settings are environment variables only, never command arguments:

    GENIE_APP_URL       the game's address, https only, for example https://your-game.example
    GENIE_HELPER_KEY    the same 32 or more random characters as on the game's service
    GENIE_OLLAMA_MODEL  optional, default qwen3:14b
    GENIE_OLLAMA_URL    optional, default http://127.0.0.1:11434 ; this computer only

Set `OLLAMA_NO_CLOUD=1` for Ollama itself too (an Ollama setting, not one this file reads), so that Ollama
runs nothing elsewhere. This helper also refuses a model whose name ends in "cloud", or that Ollama lists or
answers with a `remote_host` or `remote_model`, whatever its local name.

The key travels in a header inside TLS, checked against the computer's certificates. No redirect is followed.
The call to the app uses the computer's proxy, if one is set: a proxy sees only the app's host name, never the
header or the body. The calls to Ollama never use a proxy. It prints no key, question, answer or company.
"""

from __future__ import annotations

import http.client
import ipaddress
import json
import os
import re
import select
import socket
import ssl
import threading
import time
import urllib.error
import urllib.request
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import SplitResult, urlsplit

KEY_HEADER = "X-Genie-Helper-Key"
DEFAULT_MODEL = "qwen3:14b"
DEFAULT_OLLAMA = "http://127.0.0.1:11434"
MIN_KEY_CHARS = 32

EVERY_SECONDS = 30
AFTER_BAD_KEY_SECONDS = 300
RETRY_SECONDS = (5, 10, 20, 40, 60, 60, 60, 60, 60)  # handing in: about six minutes
APP_TIMEOUT = 30.0
OLLAMA_TIMEOUT = 30.0
GIVE_UP_AFTER = 25 * 60  # the app gives a wish 30 minutes

MAX_ANSWER_BYTES = 64 * 1024  # the app's own cap
MAX_APP_BYTES = 256 * 1024
MAX_TAGS_BYTES = 4 * 1024 * 1024
MAX_CHAT_BYTES = 1024 * 1024
OPTIONS = {"num_ctx": 16384, "num_predict": 4000, "temperature": 0}

# The app's own rule for a model's name (backend/app/records/genie_model.py).
_PART = r"[A-Za-z0-9](?:[A-Za-z0-9_-]|\.(?![A-Za-z]{2}))"
_MODEL = re.compile(_PART + r"{0,39}(?::" + _PART + r"{0,38})?")
_WISH_ID = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}")
_PREFIX = "/api/genie/helper"

FAILURES = {
    "timeout": "Ollama took too long.",
    "ollama_failed": "Ollama could not answer.",
    "cut_short": "The answer was cut short.",
    "bad_shape": "The answer had the wrong shape.",
}
STATE_WORDS = {
    "ready": "Ready. Waiting for a wish.",
    "no_ollama": "Ollama is not running.",
    "no_model": "The model is missing.",
    "remote": "The model runs somewhere else, not on this computer. It is refused.",
}
WRONG_KEY = (
    "The app refused the key: the key is not the same as the app's. Trying again later."
)


class SettingsError(ValueError):
    """A setting is missing or refused. The message never repeats its value."""


class Unreachable(Exception):
    """The app could not be asked. `certificate`: its certificate was not trusted."""

    def __init__(self, certificate: bool = False) -> None:
        super().__init__()
        self.certificate = certificate


class Failed(Exception):
    """Why a wish failed: one of FAILURES."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


# --- settings ---


@dataclass(frozen=True)
class Settings:
    app_url: str
    key: str = field(repr=False)
    model: str
    ollama_host: str  # a loopback address, never a name
    ollama_port: int


def _split(url: str, name: str) -> tuple[SplitResult, int | None]:
    """A plain address: no space, no user, no path, query or fragment."""
    refused = SettingsError(f"{name} is not a plain address.")
    if any(c <= " " or c == "\\" or ord(c) > 126 for c in url):
        raise refused
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError:
        raise refused from None
    if (
        not parts.hostname
        or "@" in parts.netloc
        or parts.path not in ("", "/")
        or "?" in url
        or "#" in url
    ):
        raise refused
    return parts, port


def _loopback(host: str, port: int, resolve: Callable[..., list[Any]]) -> str:
    """The loopback address to connect to. A name is allowed only as "localhost", resolved here once."""
    refused = SettingsError(
        "GENIE_OLLAMA_URL must be on this computer (127.0.0.1, ::1 or localhost)."
    )
    if host == "localhost":
        try:
            found = [
                str(item[4][0]) for item in resolve(host, port, type=socket.SOCK_STREAM)
            ]
        except OSError:
            raise refused from None
    else:
        found = [host]
    for each in found:
        try:
            ip = ipaddress.ip_address(each)
        except ValueError:  # another name, or a number written another way
            raise refused from None
        here = str(ip) == "::1" if ip.version == 6 else ip.is_loopback
        if not here:
            raise refused
    if not found:
        raise refused
    # Ollama listens on IPv4 by default.
    return min(found, key=lambda each: ":" in each)


def load_settings(
    environ: Mapping[str, str],
    *,
    resolve: Callable[..., list[Any]] = socket.getaddrinfo,
) -> Settings:
    app_url = environ.get("GENIE_APP_URL", "").strip()
    if not app_url:
        raise SettingsError("Set GENIE_APP_URL to the game's https address.")
    app, _ = _split(app_url, "GENIE_APP_URL")
    if app.scheme != "https":
        raise SettingsError("GENIE_APP_URL must start with https://")

    key = environ.get("GENIE_HELPER_KEY", "").strip()
    if len(key) < MIN_KEY_CHARS or not all(" " < c <= "~" for c in key):
        raise SettingsError(
            f"Set GENIE_HELPER_KEY: {MIN_KEY_CHARS} or more letters and digits, the same as the app's."
        )

    model = environ.get("GENIE_OLLAMA_MODEL", "").strip() or DEFAULT_MODEL
    if model.lower().endswith("cloud"):
        raise SettingsError(
            "GENIE_OLLAMA_MODEL names a cloud model. Only a model on this computer is used."
        )
    if not _MODEL.fullmatch(model):
        raise SettingsError(
            "GENIE_OLLAMA_MODEL must be a short model name, such as qwen3:14b."
        )

    ollama_url = environ.get("GENIE_OLLAMA_URL", "").strip() or DEFAULT_OLLAMA
    ollama, port = _split(ollama_url, "GENIE_OLLAMA_URL")
    if ollama.scheme != "http":
        raise SettingsError("GENIE_OLLAMA_URL must start with http://")
    port = port or 11434
    host = _loopback(str(ollama.hostname), port, resolve)
    return Settings(f"https://{app.netloc}", key, model, host, port)


# --- the app ---


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None  # urllib then raises HTTPError with the 3xx status


def app_opener() -> urllib.request.OpenerDirector:
    """Certificate and host name checked, no redirect, the computer's proxy (as a tunnel for https)."""
    return urllib.request.build_opener(
        _NoRedirect(), urllib.request.HTTPSHandler(context=ssl.create_default_context())
    )


class AppLink:
    def __init__(self, url: str, key: str, opener: Any = None) -> None:
        self._url, self._key = url, key
        self._opener = opener or app_opener()

    def post(self, path: str, body: bytes) -> tuple[int, bytes]:
        """The status and at most MAX_APP_BYTES + 1 of the body. Raises Unreachable."""
        request = urllib.request.Request(
            self._url + path,
            data=body,
            headers={"Content-Type": "application/json", KEY_HEADER: self._key},
            method="POST",
        )
        try:
            try:
                with self._opener.open(request, timeout=APP_TIMEOUT) as response:
                    return int(response.status), response.read(MAX_APP_BYTES + 1)
            except urllib.error.HTTPError as refused:
                refused.close()
                return int(refused.code), b""
        except (OSError, http.client.HTTPException) as exc:
            reason = getattr(exc, "reason", None)
            raise Unreachable(
                isinstance(reason, ssl.SSLCertVerificationError)
            ) from None


# --- Ollama ---


def _object(data: bytes) -> dict[str, Any] | None:
    try:
        said = json.loads(data)
    except (ValueError, RecursionError):
        return None
    return said if isinstance(said, dict) else None


def _elsewhere(said: Mapping[str, Any]) -> bool:
    """Ollama marks a model that runs on another machine, whatever its local name."""
    return bool(said.get("remote_host") or said.get("remote_model"))


class Ollama:
    """Plain HTTP to a loopback address: no proxy, and a redirect is only a status that is not 200."""

    def __init__(
        self,
        host: str,
        port: int,
        *,
        clock: Callable[[], float] = time.monotonic,
        slice_seconds: float = 1.0,
    ) -> None:
        self._host, self._port = host, port
        self._clock, self._slice = clock, slice_seconds

    def look(self, model: str) -> str:
        """ "ready", "no_ollama", "no_model", or "remote": there, but it runs elsewhere."""
        conn = http.client.HTTPConnection(
            self._host, self._port, timeout=OLLAMA_TIMEOUT
        )
        try:
            conn.request("GET", "/api/tags")
            response = conn.getresponse()
            data = response.read(MAX_TAGS_BYTES + 1)
            said = (
                _object(data)
                if response.status == 200 and len(data) <= MAX_TAGS_BYTES
                else None
            )
        except (OSError, http.client.HTTPException):
            return "no_ollama"
        finally:
            conn.close()
        if said is None:
            return "no_ollama"
        wanted = (model if ":" in model else model + ":latest").lower()
        listed = said.get("models")
        found = [
            entry
            for entry in (listed if isinstance(listed, list) else [])
            if isinstance(entry, dict)
            and wanted
            in (str(entry.get("name")).lower(), str(entry.get("model")).lower())
        ]
        if not found:
            return "no_model"
        return "remote" if any(map(_elsewhere, found)) else "ready"

    def chat(
        self, model: str, messages: list[dict[str, str]], schema: dict[str, Any]
    ) -> str:
        """The answer's text. Raises Failed."""
        body = json.dumps(
            {
                "model": model,
                "messages": messages,
                "stream": False,
                "format": schema,
                "think": False,
                "options": OPTIONS,
            }
        ).encode()
        deadline = self._clock() + GIVE_UP_AFTER
        conn = http.client.HTTPConnection(
            self._host, self._port, timeout=OLLAMA_TIMEOUT
        )
        try:
            conn.request(
                "POST", "/api/chat", body, {"Content-Type": "application/json"}
            )
            sock = conn.sock
            # Nothing comes until the answer is whole. Short waits let Ctrl+C through, on Windows too.
            while not select.select([sock], [], [], self._slice)[0]:
                if self._clock() > deadline:
                    raise Failed("timeout")
            response = conn.getresponse()
            data = bytearray()
            while chunk := response.read1(65536):
                data += chunk
                if len(data) > MAX_CHAT_BYTES:
                    raise Failed("bad_shape")
                if self._clock() > deadline:
                    raise Failed("timeout")
            status = response.status
        except TimeoutError:
            raise Failed("timeout") from None
        except (OSError, http.client.HTTPException):
            raise Failed("ollama_failed") from None
        finally:
            conn.close()  # also stops Ollama's work on an answer nobody waits for
        said = _object(bytes(data))
        if status != 200 or said is None or said.get("error") or _elsewhere(said):
            raise Failed("ollama_failed")
        if said.get("done_reason") != "stop":
            raise Failed("cut_short")
        message = said.get("message")
        content = message.get("content") if isinstance(message, dict) else None
        if not isinstance(content, str):
            raise Failed("bad_shape")
        return content


# --- the loop ---


def _messages(said: object) -> list[dict[str, str]] | None:
    """The question as the app sends it: role and words, nothing else."""
    if not isinstance(said, list) or not said:
        return None
    kept = []
    for message in said:
        if not isinstance(message, dict):
            return None
        role, content = message.get("role"), message.get("content")
        if role not in ("system", "user") or not isinstance(content, str):
            return None
        kept.append({"role": role, "content": content})
    return kept


def _print(text: str) -> None:
    print(text, flush=True)


class Helper:
    def __init__(
        self,
        app: AppLink,
        ollama: Ollama,
        model: str,
        *,
        say: Callable[[str], None] = _print,
        wait: Callable[[float], object] = time.sleep,
        beat_wait: Callable[[threading.Event, float], bool] = threading.Event.wait,
    ) -> None:
        self._app, self._ollama, self._model = app, ollama, model
        self._say, self._wait, self._beat_wait = say, wait, beat_wait
        self._said = ""

    def _note(self, text: str) -> None:
        """Said once, not again every half minute."""
        if text != self._said:
            self._say(text)
            self._said = text

    def _word(self, state: str) -> bytes:
        return json.dumps({"state": state, "model": self._model}).encode()

    def run(self) -> None:
        while True:
            self._wait(self.cycle())

    def cycle(self) -> float:
        """One turn. Returns the seconds to wait before the next; only Ctrl+C gets out of it."""
        try:
            return self._turn()
        except Exception as exc:  # noqa: BLE001  the message may hold the question: the type only
            self._note(f"Something went wrong ({type(exc).__name__}). Trying again.")
            return EVERY_SECONDS

    def _turn(self) -> float:
        found = self._ollama.look(self._model)
        state = "no_model" if found == "remote" else found
        try:
            status, data = self._app.post(f"{_PREFIX}/next", self._word(state))
        except Unreachable as gone:
            self._note(
                "The app's certificate is not trusted. Nothing is sent. Trying again."
                if gone.certificate
                else "The app cannot be reached. Trying again."
            )
            return EVERY_SECONDS
        if status == 401:
            self._note(WRONG_KEY)
            return AFTER_BAD_KEY_SECONDS
        if status == 403:
            self._note("The app is showing the sample town. It asks nothing.")
        elif status not in (200, 204):
            self._note("The app cannot be reached. Trying again.")
        elif status == 204 or found != "ready":
            self._note(STATE_WORDS[found])
        else:
            self._grant(data)
        return EVERY_SECONDS

    def _grant(self, data: bytes) -> None:
        wish = _object(data) if len(data) <= MAX_APP_BYTES else None
        wish_id = wish.get("id") if wish else None
        # The id goes into an address: nothing but an id.
        if not isinstance(wish_id, str) or not _WISH_ID.fullmatch(wish_id):
            self._note("The app sent something that cannot be used. Trying again.")
            return
        assert wish is not None
        self._said = ""
        self._note("A wish arrived. Studying. This can take many minutes.")
        stop = threading.Event()
        beat = threading.Thread(target=self._beat, args=(stop,), daemon=True)
        beat.start()
        try:
            self._hand_in(wish_id, self._study(wish))
        finally:
            stop.set()
            beat.join(APP_TIMEOUT)

    def _beat(self, stop: threading.Event) -> None:
        """Says "busy" while a wish is at work, so the app does not think this computer is asleep."""
        while not self._beat_wait(stop, EVERY_SECONDS):
            try:
                self._app.post(f"{_PREFIX}/next", self._word("busy"))
            except Exception:  # noqa: BLE001, S110  the main loop says what is wrong
                pass

    def _study(self, wish: Mapping[str, Any]) -> dict[str, str]:
        """What to hand in: {"answer"} or {"failed"}."""
        messages, schema = _messages(wish.get("messages")), wish.get("schema")
        if messages is None or not isinstance(schema, dict):
            return {"failed": "bad_shape"}
        try:
            # Looked up again, right before the question leaves.
            if self._ollama.look(self._model) != "ready":
                raise Failed("ollama_failed")
            return {"answer": self._ollama.chat(self._model, messages, schema)}
        except Failed as failed:
            return {"failed": failed.code}
        except Exception as exc:  # noqa: BLE001  the type only
            self._say(f"Something went wrong ({type(exc).__name__}).")
            return {"failed": "ollama_failed"}

    def _hand_in(self, wish_id: str, said: dict[str, str]) -> None:
        body = json.dumps(said).encode()
        if len(body) > MAX_ANSWER_BYTES:
            said = {"failed": "bad_shape"}
            body = json.dumps(said).encode()
        if "failed" in said:
            self._note(f"It did not work. {FAILURES[said['failed']]}")
        delays = iter(RETRY_SECONDS)
        while True:
            try:
                status = self._app.post(f"{_PREFIX}/{wish_id}", body)[0]
            except Unreachable:
                status = 0
            if status == 204:
                self._note("Handed in.")
            elif status == 409:
                self._note("The app no longer waits for that answer.")
            elif status == 401:
                self._note(WRONG_KEY)
            elif status == 413 and "answer" in said:
                said = {"failed": "bad_shape"}
                body = json.dumps(said).encode()
                self._note(f"It did not work. {FAILURES['bad_shape']}")
                continue
            else:
                delay = next(delays, None)
                if delay is not None:
                    self._note("The app cannot be reached to hand in. Trying again.")
                    self._wait(delay)
                    continue
                self._note("Could not hand in. The app will give up on this wish.")
            return


def main(
    environ: Mapping[str, str] | None = None,
    *,
    say: Callable[[str], None] = _print,
    wait: Callable[[float], object] = time.sleep,
    opener: Any = None,
) -> int:
    """`say`, `wait` and `opener` are for tests, in code only: no setting changes them."""
    try:
        cfg = load_settings(os.environ if environ is None else environ)
    except SettingsError as refused:
        say(str(refused))
        return 2
    helper = Helper(
        AppLink(cfg.app_url, cfg.key, opener),
        Ollama(cfg.ollama_host, cfg.ollama_port),
        cfg.model,
        say=say,
        wait=wait,
    )
    try:
        say("Genie helper started. Press Ctrl+C to stop.")
        helper.run()
    except KeyboardInterrupt:
        say("Stopped.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
