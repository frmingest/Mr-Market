"""S402-AC3: the sample town is made up. Each check has a broken copy that must fail."""

from __future__ import annotations

import copy
import json
import re
from pathlib import Path
from typing import Any

import pytest
from pydantic import ValidationError

from app.world import sample_check
from app.world.sample_town import SampleTown, load_sample_town

ROOT = Path(__file__).resolve().parents[3]
LIST_FILE = ROOT / "docs" / "compliance" / "made-up-names.txt"
TOWN_FILE = ROOT / "backend" / "app" / "world" / "fixtures" / "sample_town_v1.json"


def town() -> dict[str, Any]:
    data: dict[str, Any] = json.loads(TOWN_FILE.read_text(encoding="utf-8"))
    return data


def entries() -> list[tuple[str, str]]:
    return sample_check.parse_name_list(LIST_FILE.read_text(encoding="utf-8"))


def test_s402_ac3_names_and_tickers_on_list() -> None:
    assert sample_check.check_names(town(), entries()) == []
    bad_name = copy.deepcopy(town())
    bad_name["companies"][0]["name"] = "Not On The List Ltd"
    assert sample_check.check_names(bad_name, entries())
    bad_ticker = copy.deepcopy(town())
    bad_ticker["companies"][1]["ticker"] = "ZZZZ"
    assert sample_check.check_names(bad_ticker, entries())
    swapped = copy.deepcopy(town())
    a, b = swapped["companies"][0], swapped["companies"][1]
    a["ticker"], b["ticker"] = b["ticker"], a["ticker"]
    assert sample_check.check_names(swapped, entries())  # pair must match


def test_s402_ac3_list_has_30_plus_pip() -> None:
    assert sample_check.check_list(entries()) == []
    names = [n for n, _ in entries()]
    assert "Pip's Lemonade" in names
    assert ("Pip's Lemonade", "PIP") in entries()
    assert sample_check.check_list([e for e in entries() if e[1] != "PIP"])
    others = [e for e in entries() if e[1] != "PIP"]
    assert sample_check.check_list(others[:29] + [("Pip's Lemonade", "PIP")])
    assert sample_check.check_list(entries() + [("Dotted Co", "DOT.AB")])
    assert sample_check.check_list(entries() + [("Short Co", "A")])
    assert sample_check.check_list(entries() + [("Low Co", "abc")])


def test_s402_ac3_no_exchange_ticker_shape() -> None:
    assert sample_check.check_no_exchange_ticker(town()) == []
    for planted in ("ABCD.OL", "AB.L", "XYZ.US"):
        bad = copy.deepcopy(town())
        bad["companies"][2]["name"] = f"Plain Co {planted}"
        assert sample_check.check_no_exchange_ticker(bad), planted
    deep = copy.deepcopy(town())
    deep["places_later"]["book_of_wisdom"] = "see ABC.OL"
    assert sample_check.check_no_exchange_ticker(deep)


def test_s402_ac3_every_amount_coin_no_real_currency() -> None:
    assert sample_check.check_currency(town()) == []
    for path in ("position", "worth_range"):
        bad = copy.deepcopy(town())
        bad["companies"][0][path]["currency"] = "NOK"
        assert sample_check.check_currency(bad), path
    missing = copy.deepcopy(town())
    del missing["companies"][0]["worth_range"]["currency"]
    assert sample_check.check_currency(missing)
    stmt = copy.deepcopy(town())
    stmt["companies"][0]["statement"]["net_debt"]["currency"] = "USD"
    assert sample_check.check_currency(stmt)
    for token in ("NOK 5", "5 kr", "$5", "€5", "EUR", "USD"):
        bad = copy.deepcopy(town())
        bad["companies"][3]["position"]["price"] = token
        assert sample_check.check_currency(bad), token
    # A word that only contains "kr" is not a hit.
    ok = copy.deepcopy(town())
    ok["provenance"] = "Made up. Brackenmoor and Kraken are plain words."
    assert sample_check.check_currency(ok) == []


def test_s402_ac3_asof_is_newest_fact() -> None:
    assert sample_check.check_asof(town()) == []
    later = copy.deepcopy(town())
    later["as_of"] = "2026-12-02"
    assert sample_check.check_asof(later)
    earlier = copy.deepcopy(town())
    earlier["as_of"] = "2026-11-30"
    assert sample_check.check_asof(earlier)
    newer_fact = copy.deepcopy(town())
    newer_fact["companies"][5]["statement"]["as_of"] = "2026-12-05"
    assert sample_check.check_asof(newer_fact)
    none = copy.deepcopy(town())
    del none["as_of"]
    assert sample_check.check_asof(none)


def test_s402_ac3_file_loads_and_passes_every_check() -> None:
    loaded = load_sample_town()
    assert isinstance(loaded, SampleTown)
    assert len(loaded.companies) == 30
    assert sample_check.check_all(town(), entries()) == []


def test_s402_ac3_reader_refuses_a_broken_file() -> None:
    bad = town()
    bad["surprise"] = 1
    with pytest.raises(ValidationError):
        SampleTown.model_validate(bad)
    no_provenance = town()
    del no_provenance["provenance"]
    with pytest.raises(ValidationError):
        SampleTown.model_validate(no_provenance)
    number = town()
    number["companies"][0]["position"]["price"] = 100.5  # amounts are strings
    with pytest.raises(ValidationError):
        SampleTown.model_validate(number)
    nan = town()
    nan["companies"][0]["position"]["price"] = "NaN"
    with pytest.raises(ValidationError):
        SampleTown.model_validate(nan)
    dup = town()
    dup["companies"][1]["id"] = dup["companies"][0]["id"]
    with pytest.raises(ValidationError):
        SampleTown.model_validate(dup)
    no_later = town()
    no_later["places_later"] = {}
    with pytest.raises(ValidationError):
        SampleTown.model_validate(no_later)


def test_s402_ac3_list_file_lines_are_plain() -> None:
    for line in LIST_FILE.read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.startswith("#"):
            assert re.fullmatch(r"[^|]+\|[A-Z]{2,6}", line), line


# ---- S402-AC4: every case is in the town, judged by S401's rules ----


def judged() -> Any:
    from app.world.build import build_world
    from app.world.inputs import read_sample_inputs

    return build_world(read_sample_inputs())


PRICED = 24
STALE = 3


def test_s402_ac4_thirty_towers_pip_half_priced() -> None:
    towers = judged().towers
    assert len(towers) == 30
    assert "Pip's Lemonade" in {t.name for t in towers}
    assert sum(1 for t in towers if t.price.amount is not None) >= 15


def test_s402_ac4_every_wall_bank_cover_drop() -> None:
    towers = judged().towers
    walls = {t.wall.value for t in towers}
    assert walls >= {
        "basalt",
        "granite",
        "brick",
        "timber",
        "rotted",
        "unsurveyed",
        "not_applicable",
    }
    assert any(
        "of assets" in (t.wall.reason or "") for t in towers
    )  # a bank, judged on equity
    assert any(
        "one tier down" in (t.wall.reason or "") for t in towers
    )  # weak cover drops a tier


def test_s402_ac4_six_moods() -> None:
    """S501's six moods, judged on the town's written as-of day (S401-T8 wires the rule)."""
    from app.engine.tables.mood_v1 import MOOD_VALUES

    state = judged()
    assert state.rules_version.mood == "mood_v1"
    moods = {t.mood.value for t in state.towers}
    assert moods == set(MOOD_VALUES)
    assert {"gloomy", "glum", "cheery", "giddy", "masked", "asleep"} <= moods
    asleep = [t for t in state.towers if t.mood.value == "asleep"]
    assert any(
        (t.mood.reason or "").endswith("days old") for t in asleep
    )  # a stale price
    assert any(t.mood.reason == "No price yet" for t in asleep)


def test_s402_ac4_every_size_class() -> None:
    assert {t.size.value for t in judged().towers} >= {
        "great",
        "medium",
        "small",
        "tiny",
        "unknown",
    }


def test_s402_ac4_each_fog_case() -> None:
    towers = judged().towers
    no_range = [t for t in towers if t.worth_range.is_fog()]
    stale = [t for t in towers if t.price.reason == "price is older than 5 days"]
    no_statement = [t for t in towers if t.wall.value == "unsurveyed"]
    no_price = [t for t in towers if t.price.reason == "no price stored"]
    assert no_range and stale and no_statement and no_price
    assert len(no_statement) == 4
    assert any(t in no_range for t in stale)  # stale and no range together
    for t in no_range + stale + no_statement + no_price:
        assert t.worth_range.reason or t.price.reason or t.wall.reason
    assert any(t.size.value == "unknown" and t.size.reason for t in towers)


def test_s402_ac4_place_later_with_reason() -> None:
    later = [p for p in judged().places if p.state == "later"]
    assert later
    assert all(p.reason for p in later)


def test_s402_ac4_stale_from_asof_not_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    import datetime as dt

    import app.world.build as build_mod
    import app.world.inputs as inputs_mod
    from app.world.inputs import read_sample_inputs

    class Later(dt.date):
        @classmethod
        def today(cls) -> Later:
            return cls(2031, 1, 1)

    inputs = read_sample_inputs()
    assert inputs.judged_on == load_sample_town().as_of
    # the names build.py and inputs.py actually use: a clock read there would see 2031
    monkeypatch.setattr(build_mod, "date", Later)
    monkeypatch.setattr(inputs_mod, "date", Later)
    state = judged()
    assert state.as_of == inputs.judged_on
    assert sum(1 for t in state.towers if t.price.amount is not None) == PRICED
    assert (
        sum(1 for t in state.towers if t.price.reason == "price is older than 5 days")
        == STALE
    )
