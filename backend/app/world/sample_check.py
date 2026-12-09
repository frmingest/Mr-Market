"""Checks that the sample town is made up (S402-AC3). Pure: data in, a list of problems out.

An empty list means the check passed. Nothing here reads a file, the clock or the network.
The name list is `docs/compliance/made-up-names.txt`, owned by the Compliance and Security
Officer, who checks tickers against real listings by hand: there is no deny list.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from datetime import date
from typing import Any

COIN = "COIN"
MIN_NAMES = 30  # plus Pip's Lemonade
PIP = ("Pip's Lemonade", "PIP")
LIST_TICKER = re.compile(r"[A-Z]{2,6}")
EXCHANGE_TICKER = re.compile(r"[A-Z]{2,6}\.[A-Z]{1,2}")  # ET-13
REAL_CURRENCY = re.compile(r"\b(?:NOK|USD|EUR|kr)\b|[$€]")  # ET-12

_STATEMENT_FIGURES = ("net_debt", "ebitda", "equity", "total_assets")


def parse_name_list(text: str) -> list[tuple[str, str]]:
    """`Name|TICKER` lines; blank lines and `#` lines are skipped. A bad line keeps its text."""
    found: list[tuple[str, str]] = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        name, _, ticker = line.partition("|")
        found.append((name.strip(), ticker.strip()))
    return found


def check_list(entries: list[tuple[str, str]]) -> list[str]:
    """30 or more names plus Pip's Lemonade; tickers 2 to 6 capitals, no dot; no repeats."""
    problems: list[str] = []
    for name, ticker in entries:
        if not name or not LIST_TICKER.fullmatch(ticker):
            problems.append(f"bad list line: {name!r}|{ticker!r}")
    if PIP not in entries:
        problems.append("Pip's Lemonade|PIP is not on the list")
    others = [e for e in entries if e != PIP]
    if len(others) < MIN_NAMES:
        problems.append(f"{len(others)} names besides Pip's Lemonade; need {MIN_NAMES}")
    if len({n for n, _ in entries}) != len(entries):
        problems.append("a name is listed twice")
    if len({t for _, t in entries}) != len(entries):
        problems.append("a ticker is listed twice")
    return problems


def check_names(town: dict[str, Any], entries: list[tuple[str, str]]) -> list[str]:
    """Every company's name and ticker are on the list, as one pair."""
    allowed = set(entries)
    problems: list[str] = []
    for company in town.get("companies", []):
        pair = (company.get("name"), company.get("ticker"))
        if pair not in allowed:
            problems.append(
                f"{pair[0]!r} with ticker {pair[1]!r} is not on the made-up list"
            )
    return problems


def _strings(node: Any) -> Iterator[str]:
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict):
        for value in node.values():
            yield from _strings(value)
    elif isinstance(node, list):
        for value in node:
            yield from _strings(value)


def check_no_exchange_ticker(town: dict[str, Any]) -> list[str]:
    """No string anywhere is shaped like a listed ticker."""
    return [
        f"string shaped like an exchange ticker: {text!r}"
        for text in _strings(town)
        if EXCHANGE_TICKER.search(text)
    ]


def _amount_objects(company: dict[str, Any]) -> Iterator[tuple[str, Any]]:
    """Every object that holds an amount, with a label. A missing object is skipped."""
    statement = company.get("statement")
    if statement is not None:
        yield "statement", statement
        for key in _STATEMENT_FIGURES:
            if statement.get(key) is not None:
                yield f"statement.{key}", statement[key]
    if company.get("position") is not None:
        yield "position", company["position"]
    if company.get("worth_range") is not None:
        yield "worth_range", company["worth_range"]


def check_currency(town: dict[str, Any]) -> list[str]:
    """Every amount carries COIN; no string holds NOK, USD, EUR, kr, $ or the euro sign."""
    problems: list[str] = []
    for company in town.get("companies", []):
        for label, obj in _amount_objects(company):
            if obj.get("currency") != COIN:
                problems.append(
                    f"{company.get('id')}: {label} currency is {obj.get('currency')!r}, not {COIN}"
                )
    problems += [
        f"real currency in a string: {text!r}"
        for text in _strings(town)
        if REAL_CURRENCY.search(text)
    ]
    return problems


def _fact_dates(town: dict[str, Any]) -> list[str]:
    dates: list[str] = []
    for company in town.get("companies", []):
        statement = company.get("statement") or {}
        position = company.get("position") or {}
        worth = company.get("worth_range") or {}
        for value in (
            statement.get("as_of"),
            position.get("price_date"),
            worth.get("as_of"),
        ):
            if value is not None:
                dates.append(value)
    return dates


def check_asof(town: dict[str, Any]) -> list[str]:
    """The written as-of equals the newest fact date (S401-AC1)."""
    as_of = town.get("as_of")
    if as_of is None:
        return ["no as_of written"]
    dates = _fact_dates(town)
    if not dates:
        return ["no fact has a date"]
    try:
        newest = max(date.fromisoformat(d) for d in dates)
        written = date.fromisoformat(as_of)
    except (TypeError, ValueError):
        return ["a date is not YYYY-MM-DD"]
    if written != newest:
        return [f"as_of is {written}, the newest fact is {newest}"]
    return []


def check_all(town: dict[str, Any], entries: list[tuple[str, str]]) -> list[str]:
    """All S402-AC3 checks, plus the list's own shape."""
    return (
        check_list(entries)
        + check_names(town, entries)
        + check_no_exchange_ticker(town)
        + check_currency(town)
        + check_asof(town)
    )
