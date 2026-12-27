"""S408-T2: the facts the Genie reads. Criteria: S408-AC3 (what the AI reads) and S408-AC4 (blind).

Companies and figures are made up.
"""

from __future__ import annotations

import ast
import hashlib
import json
import re
import uuid
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from sqlalchemy import event

from app.brain.facts_load import load_facts
from app.brain.facts_v1 import (
    REASON_WORDS,
    Amount,
    Fact,
    build_facts,
    facts_text,
    figure_text,
    fingerprint,
)
from app.engine.tables import returns_record_v1 as rt
from app.engine.world_rules.returns_record_v1 import ReturnsRecord
from app.engine.world_rules.worth_for_v1 import ReportedYear
from app.facts.filings.extraction.ifrs_statement import Statement, StatementLine
from app.models.book import BookPage, LookBack
from app.models.whys import Why
from app.models.world_facts import Account, Company, Position, PricePoint, WorthRange
from app.records.library import LINES
from tests.api.library_town import hold, report
from tests.api.test_s404_holdings_route import Town, _town

BACKEND = Path(__file__).resolve().parents[2]
TODAY = date(2026, 12, 7)
PIP = "Pip's Lemonade"
OUT = datetime(2026, 3, 20, 7, tzinfo=UTC)
Y25, Y24, Y23 = date(2025, 12, 31), date(2024, 12, 31), date(2023, 12, 31)

# ---- pure builder -----------------------------------------------------------------


def lines(currency: str = "NOK", **values: str) -> dict[str, Amount]:
    return {
        name: Amount(Decimal(v), None if name == "shares" else currency)
        for name, v in values.items()
    }


def filed(end: date, bank: bool | None = False) -> ReportedYear:
    return ReportedYear(end, end + timedelta(days=80), "NOK", {}, bank)


RECORD = ReturnsRecord("mixed", 4, 5, Decimal("0.10"), None, Y25)


def built(
    newest: dict[str, Amount],
    previous: dict[str, Amount] | None,
    *,
    ends: tuple[date, ...] = (Y25, Y24),
    bank: bool | None = False,
    record: ReturnsRecord = RECORD,
) -> list[str]:
    report_years = {Y25: newest} | ({} if previous is None else {ends[1]: previous})
    facts = build_facts(
        [(Y25, newest)],
        [filed(end, bank) for end in ends],
        report_years,
        record,
    )
    return [f.text for f in facts]


def directions(texts: list[str]) -> list[str]:
    """The nine direction facts: after the one year's nine figures."""
    return texts[9:18]


UP = "Operating profit, 2024-12-31 to 2025-12-31, NOK: up"
UNKNOWN = "Operating profit, change to 2025-12-31: not known"


@pytest.mark.parametrize(
    ("new", "old", "want"),
    [
        ("70000000", "60000000", UP),
        ("-46000000", "-45000000", UP.replace(": up", ": down")),
        ("0", "-1", UP),
        # Both are shown as "1 235 million".
        ("1234567890", "1234600000", UP.replace(": up", ": same")),
        # "1.00 million" and "1.0 million": one amount at the shown rounding.
        ("999999", "1000000", UP.replace(": up", ": same")),
        ("70500000", "70499999", UP),
        ("0", "0", UP.replace(": up", ": same")),
    ],
)
def test_s408_ac3_unknown_direction_rounding(new: str, old: str, want: str) -> None:
    got = built(lines(operating_profit=new), lines(operating_profit=old))
    assert directions(got)[0] == want


@pytest.mark.parametrize(
    ("case", "newest", "previous", "ends"),
    [
        ("no earlier year", lines(operating_profit="2"), None, (Y25,)),
        (
            "gap year",
            lines(operating_profit="2"),
            lines(operating_profit="1"),
            (Y25, Y23),
        ),
        (
            "two currencies",
            lines(operating_profit="2"),
            lines("USD", operating_profit="1"),
            (Y25, Y24),
        ),
        ("earlier missing", lines(operating_profit="2"), lines(), (Y25, Y24)),
        ("newest missing", lines(), lines(operating_profit="1"), (Y25, Y24)),
        (
            "comparative not in the report",
            lines(operating_profit="2"),
            None,
            (Y25, Y24),
        ),
        (
            "earlier year claimed twice",
            lines(operating_profit="2"),
            lines(operating_profit="1"),
            (Y25, Y24, date(2025, 1, 5)),
        ),
        (
            "newest year claimed twice",
            lines(operating_profit="2"),
            lines(operating_profit="1"),
            (Y25, Y24, date(2026, 1, 5)),
        ),
    ],
)
def test_s408_ac3_unknown_direction(
    case: str,
    newest: dict[str, Amount],
    previous: dict[str, Amount] | None,
    ends: tuple[date, ...],
) -> None:
    assert directions(built(newest, previous, ends=ends))[0] == UNKNOWN, case


def test_s408_ac3_unknown_shares_direction_is_never_known() -> None:
    got = built(lines(shares="200"), lines(shares="100"))
    assert got[8] == "Shares, year to 2025-12-31: 200"
    assert got[17] == "Shares, change to 2025-12-31: not known"


def test_s408_ac3_unknown_missing_figures_are_not_found_never_zero() -> None:
    facts = build_facts([(Y25, {})], [filed(Y25)], {}, RECORD)
    assert [f.text for f in facts[:9]] == [
        f"{label}, year to 2025-12-31: not found"
        for label in (
            "Operating profit",
            "Interest paid",
            "Profit to the owners",
            "Equity",
            "Everything it has",
            "Cash",
            "Borrowings",
            "Spent on equipment",
            "Shares",
        )
    ]
    assert not any(f.known for f in facts[:18])


def test_s408_ac3_unknown_money_without_a_currency_is_not_found() -> None:
    got = built({"cash": Amount(Decimal(5), None)}, None, ends=(Y25,))
    assert got[5] == "Cash, year to 2025-12-31: not found"


def test_s408_ac3_unknown_each_figure_keeps_its_own_year_and_currency() -> None:
    facts = build_facts(
        [(Y25, lines(cash="5")), (Y24, lines("USD", cash="0"))],
        [filed(Y25), filed(Y24)],
        {},
        RECORD,
    )
    texts = [f.text for f in facts]
    assert texts[5] == "Cash, year to 2025-12-31: 5 NOK"
    assert texts[14] == "Cash, year to 2024-12-31: 0 USD"
    assert facts[14].known  # a proven zero is a figure
    assert [f.number for f in facts] == list(range(1, 30))


@pytest.mark.parametrize(
    ("bank", "word", "known"),
    [(True, "yes", True), (False, "no", True), (None, "not known", False)],
)
def test_s408_ac3_unknown_bank_flag(bank: bool | None, word: str, known: bool) -> None:
    facts = build_facts([(Y25, {})], [filed(Y25, bank)], {}, RECORD)
    assert facts[-1] == Fact(20, f"Bank or insurer, year to 2025-12-31: {word}", known)


def _record(
    tier: str, reason: str | None, year_end: date | None = Y25
) -> ReturnsRecord:
    return ReturnsRecord(tier, None, None, None, reason, year_end)


@pytest.mark.parametrize(
    ("record", "text", "known"),
    [
        (
            RECORD,
            "Returns record to 2025-12-31: 4 of 5 years returned 10% or better",
            True,
        ),
        (
            ReturnsRecord("thin", 0, 5, Decimal("0.10"), None, Y25),
            "Returns record to 2025-12-31: 0 of 5 years returned 10% or better",
            True,
        ),
        (
            _record("unknown", "no_money"),
            "Returns record to 2025-12-31: not known. Cash covers all the money in the business.",
            False,
        ),
        (
            _record("unknown", "no_report", None),
            "Returns record: not known. No yearly report is read.",
            False,
        ),
    ],
)
def test_s408_ac3_unknown_returns_record(
    record: ReturnsRecord, text: str, known: bool
) -> None:
    facts = build_facts([(Y25, {})], [filed(Y25)], {}, record)
    assert facts[-2] == Fact(19, text, known)


@pytest.mark.parametrize(
    ("reason", "bank", "kind"),
    [
        ("bank", True, "a bank or insurer"),
        ("bank", False, "this kind of company"),  # only its sector says so
        ("bank", None, "this kind of company"),
        ("fund", True, "a fund"),
        ("fund", False, "a fund"),
        ("fund", None, "a fund"),
    ],
)
def test_s408_ac3_unknown_no_record_agrees_with_the_bank_flag(
    reason: str, bank: bool | None, kind: str
) -> None:
    record = _record("not_applicable", reason)
    facts = build_facts([(Y25, {})], [filed(Y25, bank)], {}, record)
    assert facts[-2] == Fact(19, f"No returns record for {kind}", False)


@pytest.mark.parametrize(
    ("days", "known"),
    [
        (184, False),  # a six month year
        (349, False),
        (350, True),
        (364, True),
        (371, True),
        (380, True),
        (381, False),
        (549, False),  # an 18 month year
    ],
)
def test_s408_ac3_unknown_direction_needs_two_years_of_one_length(
    days: int, known: bool
) -> None:
    before = Y25 - timedelta(days=days)
    got = built(
        lines(operating_profit="2"), lines(operating_profit="1"), ends=(Y25, before)
    )
    want = UP.replace("2024-12-31", before.isoformat()) if known else UNKNOWN
    assert directions(got)[0] == want


@pytest.mark.parametrize(
    ("ends", "known"),
    [
        ((Y25, Y24, date(2024, 6, 30)), False),  # the older year has six months
        ((Y25, Y24, date(2023, 6, 30)), False),  # it has 18 months
        ((Y25, Y24, date(2023, 12, 31)), True),
        ((Y25, Y24, date(2022, 12, 31)), True),  # a gap before it: not checked
        ((Y25, Y24), True),  # no year end before it: not checked
    ],
)
def test_s408_ac3_unknown_direction_needs_a_whole_older_year(
    ends: tuple[date, ...], known: bool
) -> None:
    got = built(lines(operating_profit="2"), lines(operating_profit="1"), ends=ends)
    assert directions(got)[0] == (UP if known else UNKNOWN)


def test_s408_ac3_unknown_reasons_are_the_ones_the_game_words() -> None:
    words = (BACKEND.parent / "frontend/src/data/words/marks.ts").read_text("utf-8")
    block = words.split("reasons: {")[1].split("},")[0]
    assert REASON_WORDS == dict(re.findall(r'(\w+): "([^"]*)"', block))
    assert set(REASON_WORDS) == set(rt.REASONS) - rt.NEVER_APPLIES


@pytest.mark.parametrize(
    ("raw", "shown"),
    [
        ("1234567890", "1 235 million"),
        ("950000", "0.95 million"),
        ("-45600000", "-46 million"),
        ("4000", "4 000"),
        ("0", "0"),
        ("-0.00", "0"),
        ("9999.5", "10 000"),
        ("999999", "1.00 million"),
        ("1250000", "1.3 million"),
        ("-1250000", "-1.3 million"),
        ("10500000", "11 million"),
        ("0.4000000000", "0.4"),
        ("99999999999999999999000000", "99 999 999 999 999 999 999 million"),
    ],
)
def test_s408_ac3_unknown_figures_are_rounded_as_the_library_shows_them(
    raw: str, shown: str
) -> None:
    assert figure_text(Decimal(raw), shares=False) == shown


def test_s408_ac3_unknown_share_counts_keep_one_decimal() -> None:
    assert figure_text(Decimal(12345678), shares=True) == "12.3 million"
    assert figure_text(Decimal(99999999), shares=True) == "100.0 million"


# ---- loaded from stored facts -----------------------------------------------------


@pytest.fixture()
def town() -> Iterator[Town]:
    t = _town()
    with t.client:
        yield t


def statement(end: date, currency: str = "NOK", **values: str) -> Statement:
    made = {
        "operating_profit": "70000000",
        "interest_paid": "9000000",
        "profit_to_ordinary": "-45600000",
        "ordinary_equity": "400000000",
        "total_assets": "1000000000",
        "cash": "50000000",
        "borrowings": "0",
        "capital_spending": "12000000",
        "shares": "12345678",
    } | values
    stored = {
        name: StatementLine(
            Decimal(v), -6, "tag", None if name == "shares" else currency
        )
        for name, v in made.items()
        if v
    }
    return Statement(end, currency, stored, False)


def pip(t: Town, **said: str | None) -> uuid.UUID:
    c = hold(t, PIP, **said)[PIP]
    older = statement(Y24, operating_profit="60000000", shares="12000000")
    newest = statement(Y25, interest_paid="")
    report(t, c, "400", OUT - timedelta(days=365), older)
    report(t, c, "500", OUT, newest, older)
    return c


def loaded(t: Town, company: uuid.UUID) -> tuple[Fact, ...]:
    with t.factory() as db:
        facts = load_facts(db, company, TODAY)
    assert facts is not None
    return facts


FULL = """\
1. Operating profit, year to 2025-12-31: 70 million NOK
2. Interest paid, year to 2025-12-31: not found
3. Profit to the owners, year to 2025-12-31: -46 million NOK
4. Equity, year to 2025-12-31: 400 million NOK
5. Everything it has, year to 2025-12-31: 1 000 million NOK
6. Cash, year to 2025-12-31: 50 million NOK
7. Borrowings, year to 2025-12-31: 0 NOK
8. Spent on equipment, year to 2025-12-31: 12 million NOK
9. Shares, year to 2025-12-31: 12.3 million
10. Operating profit, year to 2024-12-31: 60 million NOK
11. Interest paid, year to 2024-12-31: 9.0 million NOK
12. Profit to the owners, year to 2024-12-31: -46 million NOK
13. Equity, year to 2024-12-31: 400 million NOK
14. Everything it has, year to 2024-12-31: 1 000 million NOK
15. Cash, year to 2024-12-31: 50 million NOK
16. Borrowings, year to 2024-12-31: 0 NOK
17. Spent on equipment, year to 2024-12-31: 12 million NOK
18. Shares, year to 2024-12-31: 12.0 million
19. Operating profit, 2024-12-31 to 2025-12-31, NOK: up
20. Interest paid, change to 2025-12-31: not known
21. Profit to the owners, 2024-12-31 to 2025-12-31, NOK: same
22. Equity, 2024-12-31 to 2025-12-31, NOK: same
23. Everything it has, 2024-12-31 to 2025-12-31, NOK: same
24. Cash, 2024-12-31 to 2025-12-31, NOK: same
25. Borrowings, 2024-12-31 to 2025-12-31, NOK: same
26. Spent on equipment, 2024-12-31 to 2025-12-31, NOK: same
27. Shares, change to 2025-12-31: not known
28. Returns record to 2025-12-31: not known. Under five years of reports.
29. Bank or insurer, year to 2025-12-31: no"""


def test_s408_ac3_nothing_else_leaves_the_practice_company_in_full(town: Town) -> None:
    facts = loaded(town, pip(town))
    assert facts_text(facts) == FULL
    assert [f.number for f in facts if not f.known] == [2, 20, 27, 28]


PLANTED = {
    "name": "Zyxcompanyname",
    "ticker": "ZYXTICK",
    "sector": "Zyxsector",
    "isin": "ZYXISIN00001",
    "price_symbol": "ZYXSYM.OL",
    "account": "Zyxaccount",
    "why": "Zyxwhy because of the owner",
}


def test_s408_ac3_nothing_else_leaves(town: Town) -> None:
    c = pip(town)
    with town.factory() as db:
        company = db.get(Company, c)
        assert company is not None
        for field in ("name", "ticker", "sector", "isin", "price_symbol"):
            setattr(company, field, PLANTED[field])
        account = db.query(Account).one()
        account.name, account.cash, account.currency = (
            PLANTED["account"],
            Decimal(7717717),
            "NOK",
        )
        db.query(Position).one().quantity = Decimal(8828828)
        db.add(
            PricePoint(
                company_id=c,
                as_of=TODAY,
                value=Decimal("5539.53"),
                currency="NOK",
                source="Zyxpricesource",
            )
        )
        db.add(
            WorthRange(
                company_id=c,
                as_of=TODAY,
                low=Decimal("6616.1"),
                middle=Decimal("6626.2"),
                high=Decimal("6636.3"),
                currency="NOK",
                source="Zyxworth",
                rule_version="worth_v1",
            )
        )
        db.add(_why(c))
        db.commit()
    text = facts_text(loaded(town, c))
    assert text == FULL  # not one byte from any private field
    for planted in (
        *PLANTED.values(),
        str(c),
        c.hex,
        "7717717",
        "8828828",
        "5539",
        "6616",
        "Zyx",
        "Pip",
        "Lemonade",
    ):
        assert planted.lower() not in text.lower(), planted


def _why(company: uuid.UUID) -> Why:
    return Why(
        company_id=company,
        why=PLANTED["why"],
        wrong_if=PLANTED["why"],
        written_at=OUT,
        written_on=OUT.date(),
        wall_value="granite",
        world_rules="world_rules_v1",
    )


def test_s408_ac3_unknown_nothing_read_or_not_held_gives_no_facts(town: Town) -> None:
    ids = hold(town, "DEMO-1")
    with town.factory() as db:
        assert load_facts(db, ids["DEMO-1"], TODAY) is None
        assert load_facts(db, uuid.uuid4(), TODAY) is None


def test_s408_ac3_unknown_direction_uses_the_newest_reports_own_comparative(
    town: Town,
) -> None:
    c = hold(town, PIP)[PIP]
    report(town, c, "400", OUT - timedelta(days=365), statement(Y24, cash="1"))
    # The newest report restates 2024's cash: it, not the older one, speaks.
    report(town, c, "500", OUT, statement(Y25), statement(Y24, cash="90000000"))
    texts = [f.text for f in loaded(town, c)]
    assert "Cash, year to 2024-12-31: 90 million NOK" in texts
    assert "Cash, 2024-12-31 to 2025-12-31, NOK: down" in texts


# ---- S408-AC4: blind to the owner's view ------------------------------------------

_PRIVATE = re.compile(r"why|look_?back|book|last_search", re.IGNORECASE)
# The registry of every table, for Alembic. It names all models and calls nothing.
_REGISTRY = "app.models"


def _file(module: str) -> Path | None:
    path = BACKEND.joinpath(*module.split("."))
    for found in (path.with_suffix(".py"), path / "__init__.py"):
        if found.is_file():
            return found
    return None


def _imports(module: str) -> set[str]:
    path = _file(module)
    assert path is not None, module
    package = module if path.name == "__init__.py" else module.rpartition(".")[0]
    found: set[str] = set()
    for node in ast.walk(ast.parse(path.read_text("utf-8"))):
        if isinstance(node, ast.Import):
            found |= {a.name for a in node.names}
        elif isinstance(node, ast.ImportFrom):
            parts = package.split(".")
            base = ".".join(parts[: len(parts) - node.level + 1]) if node.level else ""
            origin = ".".join(p for p in (base, node.module) if p)
            found |= {origin, *(f"{origin}.{a.name}" for a in node.names)}
        name = getattr(node, "id", getattr(node, "attr", None))
        assert name not in ("__import__", "import_module"), f"{module} imports by name"
    names = {n for n in found if n.startswith("app") and _file(n)}
    # Importing a module runs its packages too.
    return {
        ".".join(n.split(".")[:i]) for n in names for i in range(1, n.count(".") + 2)
    }


def _reachable(start: str, not_followed: str | None = None) -> set[str]:
    seen: set[str] = set()
    queue = [start]
    while queue:
        module = queue.pop()
        if module in seen:
            continue
        seen.add(module)
        if module != not_followed:
            queue.extend(_imports(module))
    return seen


def test_s408_ac4_blind_imports() -> None:
    for module in ("app.brain.lines_v1", "app.records.genie"):
        asks = _reachable(module, not_followed=_REGISTRY)
        assert "app.brain.facts_v1" in asks, module  # the walk does follow
        assert not {m for m in asks if _PRIVATE.search(m)}, module
        assert not {m for m in asks if m.startswith("app.api")}, module
    pure = _reachable("app.brain.facts_v1")
    assert not {m for m in pure if _PRIVATE.search(m)}
    assert not {
        m for m in pure if m.startswith(("app.models", "app.api", "sqlalchemy"))
    }
    loader = _reachable("app.brain.facts_load", not_followed=_REGISTRY)
    assert "app.records.library_read" in loader  # the walk does follow
    assert not {m for m in loader if _PRIVATE.search(m)}
    assert not {m for m in loader if m.startswith("app.api")}
    # The walk would see them: the why's own reader reaches its table.
    assert "app.models.whys" in _reachable("app.records.whys", not_followed=_REGISTRY)


def test_s408_ac4_blind_imports_no_private_table_is_read(town: Town) -> None:
    c = pip(town)
    said: list[str] = []

    def heard(conn: object, cursor: object, statement: str, *rest: object) -> None:
        said.append(statement)

    with town.factory() as db:
        engine = db.get_bind()
        event.listen(engine, "before_cursor_execute", heard)
        try:
            load_facts(db, c, TODAY)
        finally:
            event.remove(engine, "before_cursor_execute", heard)
    assert said and all(s.lstrip().upper().startswith("SELECT") for s in said)
    private = {m.__tablename__ for m in (Why, LookBack, BookPage)}
    assert not [s for s in said if any(re.search(rf"\b{t}\b", s) for t in private)]


def test_s408_ac4_same_bytes(town: Town) -> None:
    c = pip(town)
    before = loaded(town, c)
    with town.factory() as db:
        db.add(_why(c))
        db.commit()
    after = loaded(town, c)
    assert before == after
    assert facts_text(before).encode() == facts_text(after).encode()
    versions = {"prompt_version": "v1", "lines_version": "lines_v1"}
    assert fingerprint(facts_text(before), **versions) == fingerprint(
        facts_text(after), **versions
    )


def test_s408_ac4_same_bytes_fingerprint_covers_text_and_both_versions() -> None:
    got = fingerprint("1. a", prompt_version="v1", lines_version="lines_v1")
    assert (
        got
        == hashlib.sha256(json.dumps(["1. a", "v1", "lines_v1"]).encode()).hexdigest()
    )
    others = [
        fingerprint("1. b", prompt_version="v1", lines_version="lines_v1"),
        fingerprint("1. a", prompt_version="v2", lines_version="lines_v1"),
        fingerprint("1. a", prompt_version="v1", lines_version="lines_v2"),
        fingerprint("1. av1", prompt_version="", lines_version="lines_v1"),
    ]
    assert len({got, *others}) == 5


def test_s408_ac3_unknown_lines_are_the_librarys_nine() -> None:
    facts = build_facts([(Y25, {})], [filed(Y25)], {}, RECORD)
    assert len(facts) == 2 * len(LINES) + 2
