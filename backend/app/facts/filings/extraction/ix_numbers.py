"""One printed, tagged number to an exact Decimal (S407-T1).

Provenance: Aladdin `extraction/ixbrl.py` (`_ix_number`), tightened (S407 plan, decision 6).

The tag's `format` says how the number is printed, `scale` and `sign` how to read it; nothing is inferred.
Tightened here: only the formats listed below are read. Aladdin read an unknown format as "comma is a
thousands mark", which makes "1 234,5" (numspacecomma) ten times too big. An unlisted format is unknown, and so is a number whose
marks do not fit its format ("1,5" as a dot decimal).
"""

from __future__ import annotations

import re
from decimal import Context, Decimal

from lxml import etree

IX = "http://www.xbrl.org/2013/inlineXBRL"
_NIL = "{http://www.w3.org/2001/XMLSchema-instance}nil"

# The Inline XBRL Transformation Registry's plain number formats, old and new names:
# the thousands marks each allows, and its decimal mark.
_FORMATS: dict[str, tuple[str, str]] = {
    "numdotdecimal": (", ", "."),
    "num-dot-decimal": (", ", "."),
    "num-dot-decimal-apos": (", '", "."),
    "numcommadot": (",", "."),
    "numspacedot": (" ", "."),
    "numcommadecimal": (". ", ","),
    "num-comma-decimal": (". ", ","),
    "num-comma-decimal-apos": (". '", ","),
    "numdotcomma": (".", ","),
    "numspacecomma": (" ", ","),
    "numcomma": ("", ","),
}
_FIXED_ZERO = "fixed-zero"  # zero whatever is printed
_DASH_ZERO = frozenset({"zerodash", "numdash"})  # zero only for a printed dash

_DASH = re.compile("[-\u2010-\u2015\u2212]+")
_SPACE = re.compile("[\\s\u00a0\u2009\u202f]")
_APOSTROPHE = re.compile("[\u2019\u02bc]")
_PLAIN = re.compile(r"[0-9]+(\.[0-9]+)?", re.ASCII)
_SCALE = re.compile(r"[+-]?[0-9]{1,2}", re.ASCII)
_DECIMALS = re.compile(r"[+-]?[0-9]{1,2}", re.ASCII)

# What `Numeric(28, 10)` holds: 18 digits before the point, 10 after. More is refused, never rounded.
_MAX_ADJUSTED = 17
_MIN_EXPONENT = -10
_MAX_CHARS = 60
_MAX_DEPTH = 20
_MAX_PLACES = 12  # rounded to a trillion, or to the twelfth decimal
_EXACT = Context(prec=100)


def _printed(element: etree._Element, depth: int = 0) -> str | None:
    """The number's own text, without `ix:exclude` parts and comments. None if an entity
    hides text, or the markup is nested past any real report."""
    if depth > _MAX_DEPTH:
        return None
    parts = [element.text or ""]
    for child in element:
        if isinstance(child, etree._Entity):
            return None
        if isinstance(child.tag, str) and child.tag != f"{{{IX}}}exclude":
            inner = _printed(child, depth + 1)
            if inner is None:
                return None
            parts.append(inner)
        parts.append(child.tail or "")
    return "".join(parts)


def _grouped(text: str, marks: str, point: str) -> str | None:
    """Plain digits from "1 234,5". A thousands mark must part groups of three, all with one mark."""
    whole, dot, places = text.partition(point)
    if dot and re.fullmatch(r"[0-9]+", places, re.ASCII) is None:
        return None
    used = {char for char in whole if not char.isdigit()}
    if used:
        mark = used.pop()
        if used or mark not in marks:
            return None
        first, *rest = whole.split(mark)
        if (
            first == "0"
            or not 1 <= len(first) <= 3
            or any(len(group) != 3 for group in rest)
        ):
            return None
        whole = "".join((first, *rest))
    elif not whole and not dot:
        return None
    return f"{whole or '0'}.{places}" if dot else whole


def _unsigned(raw: str, fmt: str) -> Decimal | None:
    printed = raw.strip()
    if fmt == _FIXED_ZERO or (fmt in _DASH_ZERO and _DASH.fullmatch(printed)):
        return Decimal(0)
    if len(printed) > _MAX_CHARS:
        return None
    text: str | None = None
    if fmt == "":
        text = printed
    elif fmt in _FORMATS:
        marks, point = _FORMATS[fmt]
        text = _grouped(_APOSTROPHE.sub("'", _SPACE.sub(" ", printed)), marks, point)
    if text is None or _PLAIN.fullmatch(text) is None:
        return None
    return Decimal(text)


def _storable(value: Decimal) -> bool:
    if value == 0:
        return True
    exponent = value.normalize(_EXACT).as_tuple().exponent
    return (
        value.adjusted() <= _MAX_ADJUSTED
        and isinstance(exponent, int)
        and exponent >= _MIN_EXPONENT
    )


def read_number(element: etree._Element) -> Decimal | None:
    """The tagged value, or None: nil, an unlisted format, or anything not plainly a number."""
    if element.get(_NIL) in ("true", "1"):
        return None
    raw = _printed(element)
    if raw is None:
        return None
    number = _unsigned(raw, (element.get("format") or "").rpartition(":")[2].lower())
    scale = element.get("scale", "0").strip()
    if number is None or _SCALE.fullmatch(scale) is None:
        return None
    value = number.scaleb(int(scale), _EXACT)
    if not _storable(value):
        return None
    sign = element.get("sign")
    if sign not in (None, "-"):
        return None
    if value == 0:
        return Decimal(0)
    # plain notation (734900000, not 7.349E+8)
    return Decimal(format(-value if sign else value, "f"))


def read_decimals(element: etree._Element) -> tuple[bool, int | None]:
    """(stated, places). "INF" is stated and exact: (True, None). Missing or absurd: (False, None)."""
    text = (element.get("decimals") or "").strip()
    if text == "INF":
        return True, None
    if _DECIMALS.fullmatch(text) is None or abs(int(text)) > _MAX_PLACES:
        return False, None
    return True, int(text)
