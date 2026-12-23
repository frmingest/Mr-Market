"""S104-T2 test helpers: a town with three made-up companies, and the bodies the whys route must refuse.

The words are made up and distinctive, so a leak into a log line or an answer is visible.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date
from decimal import Decimal

from sqlalchemy import select

from app.models.world_facts import Company, FinancialFact
from tests.api.test_s404_holdings_route import FILE_A, Town, _town

URL = "/api/whys"
WHY = "Zebrafish stands sell more every summer"
WRONG = "Zebrafish stands close two years running"
JSON = {"Content-Type": "application/json"}


@contextmanager
def open_town() -> Iterator[Town]:
    t = _town()
    with t.client:
        assert t.upload(FILE_A).status_code == 200
        yield t


def pip(t: Town) -> str:
    return tower(t, "Pip's Lemonade ASA")["id"]


def tower(t: Town, name: str) -> dict:  # type: ignore[type-arg]
    towers = t.client.get("/api/world").json()["towers"]
    return next(x for x in towers if x["name"] == name)


def post(t: Town, company: str, why: str = WHY, wrong_if: str = WRONG):  # type: ignore[no-untyped-def]
    return t.client.post(
        URL, json={"company": company, "why": why, "wrong_if": wrong_if}
    )


def current(t: Town) -> list[dict]:  # type: ignore[type-arg]
    r = t.client.get(URL)
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    return r.json()["whys"]


def survey(t: Town, company: str, **lines: str) -> None:
    """Give one company a made-up statement, so its wall is known."""
    with t.factory() as db:
        row = next(c for c in db.scalars(select(Company)) if str(c.id) == company)
        row.instrument_type, row.sector = "stock", "Consumer Staples"
        for kind, value in lines.items():
            db.add(
                FinancialFact(
                    company_id=row.id,
                    kind=kind,
                    as_of=date(2026, 6, 30),
                    value=Decimal(value),
                    currency="NOK",
                    source="made-up filings",
                )
            )
        db.commit()


def body_for(company: str, over: dict[str, object] | None = None) -> bytes:
    return json.dumps(
        {"company": company, "why": WHY, "wrong_if": WRONG} | (over or {})
    ).encode()


REFUSALS: dict[str, tuple[dict[str, object], int, str]] = {
    "why_empty": ({"why": " \u200b\t\n "}, 422, "why_empty"),
    "why_long": ({"why": "z" * 281}, 422, "why_long"),
    "wrong_if_empty": ({"wrong_if": ""}, 422, "wrong_if_empty"),
    "wrong_if_long": ({"wrong_if": "z" * 281}, 422, "wrong_if_long"),
    "unknown_company": (
        {"company": "00000000-0000-0000-0000-000000000000"},
        404,
        "not_held",
    ),
    "company_not_an_id": ({"company": "Zebrafish\ud800"}, 404, "not_held"),
    "not_text": ({"why": 7}, 422, "not_valid"),
    "a_wall_from_the_browser": ({"wall_then": "basalt"}, 422, "not_valid"),
}


BROKEN: dict[str, tuple[bytes, int, str]] = {
    "empty": (b"", 422, "not_valid"),
    "not_json": (b"Zebrafish", 422, "not_valid"),
    "not_utf8": (b'{"why": "\xff"}', 422, "not_valid"),
    "a_list": (b"[]", 422, "not_valid"),
    "deep": (b"[" * 8_000, 422, "not_valid"),
    "a_field_missing": (b'{"why": "Zebrafish"}', 422, "not_valid"),
    "over_8_kb": (b"x" * 8_193, 413, "too_big"),
    "the_cap_itself": (b"x" * 8_192, 422, "not_valid"),
}
