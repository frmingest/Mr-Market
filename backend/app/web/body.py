"""Read a request's body into memory up to a cap (S404-T5, shared by S905-T5). Nothing touches the disk."""

from __future__ import annotations

from starlette.requests import Request


async def read_capped(request: Request, most: int) -> bytes | None:
    """The body, or None once it passes the cap; nothing after that chunk is read."""
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > most:
            return None
    return bytes(data)


def is_raw_file(request: Request) -> bool:
    """A cross-site form cannot send this type, so a raw file never comes from another page (S404 decision 1)."""
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    return kind == "application/octet-stream"
