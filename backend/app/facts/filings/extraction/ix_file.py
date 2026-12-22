"""Outside report bytes to a parsed document, or a refusal (S407-T1).

Provenance: Aladdin `extraction/ixbrl.py` (`parse_ixbrl`, `_repair_xhtml`), tightened (S407 plan, decision 11).

The file is outside data (constitution rule 5). Entities, DTDs and the network are off, and a file is refused
when it could change a number behind the reader's back: its own declarations (an attribute default can flip a
sign), an entity nobody declared (a parser may drop it from `scale` without a word), or an encoding that hides
either. Aladdin's lenient fallbacks are gone: a file that is still not XML after the small repair is refused.
"""

from __future__ import annotations

import re
from html.entities import name2codepoint

from lxml import etree

from app.facts.filings.extraction.ixbrl_slim import strip_embedded_media

# Same bytes for markup in all of these, so the checks below see what the parser sees.
_ENCODINGS = frozenset(
    {"utf-8", "us-ascii", "ascii", "iso-8859-1", "iso-8859-15", "windows-1252"}
)
_ENCODING = re.compile(rb"\bencoding\s*=\s*[\"']([^\"']*)[\"']")
_DOCTYPE = b"<!DOCTYPE"
# What may stand before a document type: the XML line, blanks, whole comments and instructions.
_PROLOG = re.compile(
    rb"(?:\xef\xbb\xbf)?+(?:\s++|<!--(?:(?!--).)*+-->|<\?(?:(?!\?>).)*+\?>)*+",
    re.DOTALL,
)
# One whole document type without declarations of its own. Possessive (`++`): never tried twice.
_PLAIN_DOCTYPE = re.compile(rb"<!DOCTYPE(?:[^>\[\"']++|\"[^\"]*+\"|'[^']*+')*+>")

# The walk over names in scope slows with names times nesting. A real report has a few dozen.
_MAX_NAMESPACES = 100_000

_OPENING = re.compile(rb"<(style|script)\b[^<>]*(?<!/)>", re.IGNORECASE)
_BARE_AMPERSAND = re.compile(rb"&(?!(?:#\d+|#x[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);)")
# XHTML's own names (&nbsp;), which XML does not know without the DTD. The five XML names stay.
_NAMED = re.compile(rb"&([A-Za-z][A-Za-z0-9]{1,9});")
_XML_NAMES = frozenset({"amp", "lt", "gt", "quot", "apos"})


class ReportUnreadableError(ValueError):
    """The file is not a tagged report this reader accepts. The message never quotes the file."""


def _named_characters(content: bytes) -> bytes:
    def number(match: re.Match[bytes]) -> bytes:
        name = match.group(1).decode("ascii")
        point = None if name in _XML_NAMES else name2codepoint.get(name)
        return match.group(0) if point is None else b"&#%d;" % point

    return _NAMED.sub(number, content)


def _refuse_odd_encoding(content: bytes) -> None:
    start = content.removeprefix(b"\xef\xbb\xbf").lstrip()
    if not start.startswith(b"<") or b"\x00" in start[:1_000]:
        raise ReportUnreadableError("the file is not plain XML text")
    if start.startswith(b"<?xml"):
        declared = _ENCODING.search(start.partition(b"?>")[0])
        name = declared.group(1).decode("ascii", "replace") if declared else "utf-8"
        if name.lower() not in _ENCODINGS:
            raise ReportUnreadableError("the file's text encoding is not accepted")


def _without_doctype(content: bytes) -> bytes:
    """Take the document type out, so that an entity nobody declared is an error and not a gap.

    Only the one at the start is taken out. Anywhere else it is refused: cutting it from a comment would
    take the comment's end with it, and the numbers that follow.
    """
    if _DOCTYPE not in content:
        return content
    prolog = _PROLOG.match(content)
    at = prolog.end() if prolog else 0
    whole = _PLAIN_DOCTYPE.match(content, at)
    if whole is None or content.find(_DOCTYPE, at + 1) >= 0:
        raise ReportUnreadableError("the file makes its own declarations")
    return content[:at] + b" " + content[whole.end() :]


def _parse_strict(content: bytes) -> etree._Element | None:
    parser = etree.XMLParser(
        huge_tree=True,
        resolve_entities=False,
        no_network=True,
        load_dtd=False,
        recover=False,
    )
    try:
        return etree.fromstring(content, parser)
    except (etree.XMLSyntaxError, ValueError):
        return None


def _repair(content: bytes) -> bytes:
    """Escape '<' and '&' inside embedded CSS and scripts, and bare '&'. A tagged number is never touched.

    One forward pass: each block is searched once, so a crafted file cannot make it slow.
    """
    lowered = content.lower()
    parts: list[bytes] = []
    at = 0
    while (opening := _OPENING.search(content, at)) is not None:
        closing = lowered.find(b"</" + opening.group(1).lower(), opening.end())
        if closing < 0:
            break  # never closed: not repairable, the strict read refuses it
        parts.append(content[at : opening.end()])
        block = content[opening.end() : closing]
        if b"nonFraction" in block:
            raise ReportUnreadableError("the file has numbers inside a style or script")
        parts.append(block.replace(b"&", b"&amp;").replace(b"<", b"&lt;"))
        at = closing
    parts.append(content[at:])
    return _BARE_AMPERSAND.sub(b"&amp;", b"".join(parts))


def parse_file(content: bytes) -> etree._Element:
    """The document's root. Raises `ReportUnreadableError` for a file that is broken or not plain data."""
    slim = _named_characters(strip_embedded_media(content).content)
    _refuse_odd_encoding(slim)
    slim = _without_doctype(slim)
    if slim.count(b"xmlns") > _MAX_NAMESPACES:
        raise ReportUnreadableError("the file declares too many namespaces")
    root = _parse_strict(slim)
    if root is None:
        root = _parse_strict(_repair(slim))
    if root is None:
        raise ReportUnreadableError("the file is not well-formed XML")
    return root
