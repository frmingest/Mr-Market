"""One stored value to JSON and back, by its column's type (S905-T1, plan decision 4). Pure.

Numbers become plain text with every digit, so nothing is rounded on the way out. On the way back a value the
column could not hold exactly is refused, never cut or rounded. An unknown value is null both ways, never 0.
A column type not named here raises `TypeError`: nothing is guessed. A refusal names no value (S905-AC12).
"""

from __future__ import annotations

import json
import re
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import JSON, Date, DateTime, Integer, Numeric, String
from sqlalchemy.types import TypeEngine

from app.models.types import GUID

_NUMBER = re.compile(r"-?(\d+)(?:\.(\d+))?", re.ASCII)
_INT_MAX = 2**31 - 1


class ValueRefused(ValueError):
    """A copy's value that this column cannot hold exactly. The message is a fixed word, never the value."""


def _utc(value: datetime) -> datetime:
    """SQLite hands back a time with no zone; every stored time is UTC."""
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def to_json(kind: TypeEngine[Any], value: Any) -> Any:
    """The value as JSON: text for ids, numbers with a point, days and times; null for unknown."""
    if value is None:
        return None
    if isinstance(kind, GUID):
        return str(value)
    if isinstance(kind, Numeric):
        if not isinstance(value, Decimal) or not value.is_finite():
            raise TypeError("a stored number is not a finite decimal")
        return format(value, "f")
    if isinstance(kind, DateTime):
        return _utc(value).isoformat()
    if isinstance(kind, Date):
        return value.isoformat()
    if isinstance(kind, String | Integer | JSON):
        return value
    raise TypeError(f"no copy rule for column type {type(kind).__name__}")


def _number(kind: Numeric[Any], text: str) -> Decimal:
    match = _NUMBER.fullmatch(text)
    if match is None or kind.precision is None or kind.scale is None:
        raise ValueRefused("number")
    whole, part = match[1].lstrip("0"), (match[2] or "").rstrip("0")
    if len(whole) > kind.precision - kind.scale or len(part) > kind.scale:
        raise ValueRefused("number_too_long")
    return Decimal(text)


def _time(text: str) -> datetime:
    value = datetime.fromisoformat(text)
    if value.utcoffset() != timedelta(0) or value.isoformat() != text:
        raise ValueRefused("time")  # the writer writes UTC only
    return value.astimezone(UTC)


def _text(kind: String, text: str) -> str:
    if kind.length is not None and len(text) > kind.length:
        raise ValueRefused("text_too_long")
    if "\x00" in text:  # Postgres cannot store it
        raise ValueRefused("text")
    text.encode("utf-8")  # half a surrogate pair cannot be stored either
    return text


def _json(value: Any) -> Any:
    """Refuses what the writer could not write again: NaN, half a surrogate pair, a nesting too deep."""
    try:
        json.dumps(value, ensure_ascii=False, allow_nan=False).encode("utf-8")
    except (ValueError, TypeError, RecursionError):
        raise ValueRefused("json") from None
    return value


def from_json(kind: TypeEngine[Any], value: Any) -> Any:
    """The stored form of a copy's value, exactly, or `ValueRefused`. Null stays None; the caller judges it."""
    if value is None:
        return None
    if isinstance(kind, JSON):
        return _json(value)
    if isinstance(kind, Integer):
        if type(value) is not int or abs(value) > _INT_MAX:
            raise ValueRefused("whole_number")
        return value
    if not isinstance(kind, GUID | Numeric | DateTime | Date | String):
        raise TypeError(f"no copy rule for column type {type(kind).__name__}")
    if not isinstance(value, str):
        raise ValueRefused("type")
    try:
        if isinstance(kind, GUID):
            made = uuid.UUID(value)
            if str(made) != value:
                raise ValueRefused("id")
            return made
        if isinstance(kind, Numeric):
            return _number(kind, value)
        if isinstance(kind, DateTime):
            return _time(value)
        if isinstance(kind, Date):
            day = date.fromisoformat(value)
            if day.isoformat() != value:
                raise ValueRefused("day")
            return day
        return _text(kind, value)
    except ValueRefused:
        raise
    except (ValueError, OverflowError):
        # The library's own message quotes the value, so it goes no further.
        raise ValueRefused("value") from None
