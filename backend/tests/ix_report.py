"""Builds small made-up inline-XBRL reports for tests (D-009: no real company, no real figure)."""

from __future__ import annotations

from dataclasses import dataclass, field

IFRS = "https://xbrl.ifrs.org/taxonomy/2025-03-27/ifrs-full"

_HEAD = f"""<?xml version="1.0" encoding="UTF-8"?>
{{doctype}}<html xmlns="http://www.w3.org/1999/xhtml"
 xmlns:ix="http://www.xbrl.org/2013/inlineXBRL"
 xmlns:xbrli="http://www.xbrl.org/2003/instance"
 xmlns:xbrldi="http://xbrl.org/2006/xbrldi"
 xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
 xmlns:iso4217="http://www.xbrl.org/2003/iso4217"
 xmlns:fake="https://example.invalid/fake"
 xmlns:pip="https://example.invalid/pip"
 xmlns:ifrs-full="{IFRS}">
<head><title>PIP made-up report</title>{{head}}</head><body>
<div style="display:none"><ix:header><ix:resources>
"""

UNITS = """
<xbrli:unit id="NOK"><xbrli:measure>iso4217:NOK</xbrli:measure></xbrli:unit>
<xbrli:unit id="USD"><xbrli:measure>iso4217:USD</xbrli:measure></xbrli:unit>
<xbrli:unit id="sh"><xbrli:measure>xbrli:shares</xbrli:measure></xbrli:unit>
<xbrli:unit id="pure"><xbrli:measure>xbrli:pure</xbrli:measure></xbrli:unit>
<xbrli:unit id="odd"><xbrli:measure>fake:NOK</xbrli:measure></xbrli:unit>
<xbrli:unit id="eps"><xbrli:divide>
<xbrli:unitNumerator><xbrli:measure>iso4217:NOK</xbrli:measure></xbrli:unitNumerator>
<xbrli:unitDenominator><xbrli:measure>xbrli:shares</xbrli:measure></xbrli:unitDenominator>
</xbrli:divide></xbrli:unit>
"""


def context(cid: str, period: str, segment: str = "") -> str:
    """`period` is "2025-12-31" (a closing date) or "2025-01-01/2025-12-31"."""
    if "/" in period:
        start, end = period.split("/")
        when = f"<xbrli:startDate>{start}</xbrli:startDate><xbrli:endDate>{end}</xbrli:endDate>"
    else:
        when = f"<xbrli:instant>{period}</xbrli:instant>"
    return (
        f'<xbrli:context id="{cid}"><xbrli:entity>'
        f'<xbrli:identifier scheme="http://standards.iso.org/iso/17442">PIP</xbrli:identifier>'
        f"{segment}</xbrli:entity><xbrli:period>{when}</xbrli:period></xbrli:context>"
    )


SEGMENT = (
    '<xbrli:segment><xbrldi:explicitMember dimension="ifrs-full:SegmentsAxis">'
    "pip:LemonadeMember</xbrldi:explicitMember></xbrli:segment>"
)

CONTEXTS = "".join(
    (
        context("y25", "2025-01-01/2025-12-31"),
        context("y24", "2024-01-01/2024-12-31"),
        context("q4", "2025-10-01/2025-12-31"),
        context("e25", "2025-12-31"),
        context("e24", "2024-12-31"),
        context("mid", "2025-06-30"),
        context("seg", "2025-01-01/2025-12-31", SEGMENT),
    )
)


def num(
    concept: str,
    text: str,
    *,
    ctx: str = "y25",
    unit: str | None = "NOK",
    fmt: str | None = "ixt:num-dot-decimal",
    scale: str | None = "6",
    decimals: str | None = "-6",
    extra: str = "",
) -> str:
    attrs = "".join(
        f' {name}="{value}"'
        for name, value in (
            ("unitRef", unit),
            ("format", fmt),
            ("scale", scale),
            ("decimals", decimals),
        )
        if value is not None
    )
    return (
        f'<p><ix:nonFraction name="{concept}" contextRef="{ctx}"{attrs} {extra}>'
        f"{text}</ix:nonFraction></p>"
    )


@dataclass
class Report:
    body: list[str] = field(default_factory=list)
    contexts: str = CONTEXTS
    units: str = UNITS
    head: str = ""
    doctype: str = ""

    def bytes(self) -> bytes:
        return (
            _HEAD.format(doctype=self.doctype, head=self.head)
            + self.contexts
            + self.units
            + "</ix:resources></ix:header></div>"
            + "".join(self.body)
            + "</body></html>"
        ).encode()


def report(*body: str, **parts: str) -> bytes:
    return Report(body=list(body), **parts).bytes()
