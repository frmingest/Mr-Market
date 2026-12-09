"""S401-AC3, AC4, AC7 and AC8: the world is built from stored facts only. Made-up data."""

from __future__ import annotations

from datetime import date
from typing import Any

import pytest
from pydantic import ValidationError

from app.schemas.world_v1 import Fact, MoneyFact, Place, RangeFact, WorldStateV1
from app.world.build import build_world
from app.world.etag import etag_for, matches
from app.world.inputs import WorldInputs, read_sample_inputs
from app.world.mood_stub import MOOD_PENDING
from app.world.places_v1 import PLACE_IDS, build_places
from app.world.price_age_stub import PRICE_AGE_LIMIT_DAYS
from app.world.sample_town import CompanyIn, PositionIn, StatementIn, WorthRangeIn

LIMIT = 5
TODAY = date(2026, 12, 1)


def walk_facts(node: Any) -> list[Fact | MoneyFact | RangeFact]:
    found: list[Fact | MoneyFact | RangeFact] = []
    if isinstance(node, Fact | MoneyFact | RangeFact):
        found.append(node)
    elif hasattr(node, "model_fields"):
        for name in type(node).model_fields:
            found += walk_facts(getattr(node, name))
    elif isinstance(node, list | tuple):
        for item in node:
            found += walk_facts(item)
    return found


def company(
    cid: str = "aa",
    *,
    price: str | None = "10",
    price_date: date | None = date(2026, 11, 30),
    statement: bool = True,
    worth: bool = True,
) -> CompanyIn:
    return CompanyIn(
        id=cid,
        name=f"Made Up {cid}",
        ticker=cid.upper() + "XX",
        sector="Industrials",
        instrument_type="stock",
        statement=StatementIn.model_validate(
            {
                "as_of": "2026-11-20",
                "currency": "COIN",
                "net_debt": {"value": "100", "currency": "COIN"},
                "ebitda": {"value": "100", "currency": "COIN"},
                "interest_cover": "9",
            }
        )
        if statement
        else None,
        position=PositionIn.model_validate(
            {
                "quantity": "2",
                "price": price,
                "currency": "COIN",
                "price_date": None if price_date is None else price_date.isoformat(),
            }
        ),
        worth_range=WorthRangeIn.model_validate(
            {
                "low": "8",
                "middle": "10",
                "high": "12",
                "currency": "COIN",
                "as_of": "2026-10-15",
            }
        )
        if worth
        else None,
    )


def inputs(*companies: CompanyIn) -> WorldInputs:
    return WorldInputs(
        mode="sample",
        source="test town",
        judged_on=TODAY,
        places_later={"book_of_wisdom": "Pages open once you have read a company."},
        companies=tuple(companies),
    )


def assert_sourced_or_fog(fact: Fact | MoneyFact | RangeFact) -> None:
    if fact.is_fog():
        assert fact.reason
    else:
        assert fact.source
        assert fact.as_of is not None


def test_s401_ac7_every_fact_sourced_or_unknown_with_reason() -> None:
    town = read_sample_inputs()
    state = build_world(town, max_age_days=LIMIT)
    facts = walk_facts(state.towers)
    assert len(state.towers) == 30
    assert len(facts) == 30 * 5
    for fact in facts:
        assert_sourced_or_fog(fact)
    # the as-of is a stored date, never the request time
    stored = {f.as_of for f in facts if f.as_of is not None}
    assert state.as_of == max(stored)
    given = {
        d
        for c in town.companies
        for d in (
            c.position.price_date,
            c.statement.as_of if c.statement else None,
            c.worth_range.as_of if c.worth_range else None,
        )
        if d is not None
    }
    assert stored <= given


def test_s401_ac7_missing_never_zero() -> None:
    town = inputs(
        company("aa"),
        company("bb", price=None, price_date=None, statement=False, worth=False),
        company("cc", price="10", price_date=None),
    )
    state = build_world(town, max_age_days=LIMIT)
    bare = state.towers[1]
    assert bare.price.amount is None and bare.price.reason
    assert bare.worth_range.low is None and bare.worth_range.reason
    assert bare.size.value in (None, "unknown") and bare.size.reason
    assert bare.wall.value in (None, "unsurveyed") and bare.wall.reason
    assert not bare.wall.is_known() and bare.wall.source is None
    # a price with no stored date cannot be sourced: unknown, not today
    nodate = state.towers[2]
    assert nodate.price.amount is None and "date" in (nodate.price.reason or "")
    for tower in state.towers:
        for fact in walk_facts(tower):
            assert_sourced_or_fog(fact)
    dump = state.model_dump_json()
    assert '"0"' not in dump and '"0.0"' not in dump


def test_s401_ac7_validator_refuses_unsourced_fact() -> None:
    with pytest.raises(ValidationError):
        Fact(value="brick", reason="why", source=None, as_of=TODAY)
    with pytest.raises(ValidationError):
        Fact(value="brick", reason="why", source="statement", as_of=None)
    with pytest.raises(ValidationError):
        Fact(value=None, reason=None)
    with pytest.raises(ValidationError):
        Fact(value="unknown", reason="")
    with pytest.raises(ValidationError):
        MoneyFact(amount="10", currency="COIN", source="s", as_of=None)
    with pytest.raises(ValidationError):
        MoneyFact(amount="10", currency=None, source="s", as_of=TODAY)
    with pytest.raises(ValidationError):
        MoneyFact(amount=None, currency=None, reason=None)
    with pytest.raises(ValidationError):
        RangeFact(
            low="1", middle="2", high=None, currency="COIN", source="s", as_of=TODAY
        )
    with pytest.raises(ValidationError):
        RangeFact(
            low="1", middle="2", high="3", currency="COIN", source=None, as_of=TODAY
        )
    # the two honest forms pass
    assert Fact(value="brick", reason="why", source="statement", as_of=TODAY).is_known()
    assert Fact(value=None, reason="not stored").is_fog()
    assert MoneyFact(amount=None, currency=None, reason="no price stored").is_fog()
    with pytest.raises(ValidationError):
        Fact.model_validate({"value": None, "reason": "x", "extra": 1})


def test_s401_ac7_places_are_d001_open_or_later_with_reason() -> None:
    assert PLACE_IDS == (
        "practice_yard",
        "courtyard",
        "holding_lands",
        "book_of_wisdom",
    )
    state = build_world(inputs(company()), max_age_days=LIMIT)
    assert [p.id for p in state.places] == list(PLACE_IDS)
    later = {p.id: p for p in state.places if p.state == "later"}
    assert set(later) == {"book_of_wisdom"} and later["book_of_wisdom"].reason
    assert all(p.reason is None for p in state.places if p.state == "open")
    with pytest.raises(ValueError, match="not a place"):
        build_places({"moon_base": "no"})
    with pytest.raises(ValidationError):
        Place(id="courtyard", name="Courtyard", state="later", reason=None)
    with pytest.raises(ValidationError):
        Place(id="courtyard", name="Courtyard", state="open", reason="why")


def test_s401_ac7_rules_versions_and_mood_stays_fog() -> None:
    state = build_world(inputs(company()), max_age_days=LIMIT)
    assert state.rules_version.world_rules == "world_rules_v1"
    assert state.rules_version.mood is None
    assert state.mode == "sample"
    assert state.towers[0].mood.is_fog()


def test_s401_ac7_etag_is_a_hash_of_the_body() -> None:
    a = build_world(inputs(company()), max_age_days=LIMIT)
    b = build_world(inputs(company()), max_age_days=LIMIT)
    c = build_world(inputs(company(price="11")), max_age_days=LIMIT)
    tag = etag_for(a)
    assert tag == etag_for(b) != etag_for(c)
    assert (
        tag.startswith('"w1-') and tag.endswith('"') and len(tag) == len('"w1-"') + 32
    )


def test_s401_ac8_empty_town_has_note() -> None:
    state = build_world(inputs(), max_age_days=LIMIT)
    assert isinstance(state, WorldStateV1)
    assert state.towers == []
    assert state.as_of is None
    assert state.note and "no holdings" in state.note.lower()
    assert [p.id for p in state.places] == list(PLACE_IDS)
    assert etag_for(state).startswith('"w1-')


def test_s401_ac8_note_never_claims_a_price_when_currencies_mix() -> None:
    other = company("bb").model_copy(
        update={
            "position": PositionIn.model_validate(
                {
                    "quantity": "2",
                    "price": "10",
                    "currency": "SHELL",
                    "price_date": "2026-11-30",
                }
            )
        }
    )
    state = build_world(inputs(company("aa"), other), max_age_days=LIMIT)
    assert all(t.size.value == "unknown" for t in state.towers)
    assert state.note == "2 of 2 companies have no size yet: exchange rates come later."


def test_s401_ac8_note_counts_by_each_towers_own_reason() -> None:
    state = build_world(
        inputs(
            company("aa"),
            company("bb"),
            company("cc"),
            company("dd"),
            company("ee", price=None),
            company("ff", statement=False),
            company("gg", price_date=date(2026, 11, 1)),
        ),
        max_age_days=LIMIT,
    )
    assert state.note == (
        "3 of 7 companies have no size yet: no price stored (1), "
        "no statement stored (1), price is older than 5 days (1)."
    )


def test_s401_ac8_note_when_every_company_has_a_size() -> None:
    state = build_world(inputs(company("aa"), company("bb")), max_age_days=LIMIT)
    assert state.note == "All 2 companies have a size."
    one = build_world(inputs(company("aa")), max_age_days=LIMIT)
    assert one.note == "The company has a size."


def test_s401_ac7_price_dated_after_the_judged_day_is_not_fresh() -> None:
    state = build_world(
        inputs(company("aa"), company("bb", price_date=date(2026, 12, 3))),
        max_age_days=LIMIT,
    )
    future = state.towers[1]
    assert future.size.value == "unknown"
    assert future.size.reason == "price date is after the as-of day"
    assert future.price.amount is None
    assert future.price.reason == "price date is after the as-of day"
    assert state.towers[0].size.value != "unknown"


def fogged(*odd: CompanyIn) -> tuple[WorldStateV1, list[Any]]:
    """Two healthy companies, so the odd ones are judged on their own fog."""
    state = build_world(inputs(company("aa"), company("bb"), *odd), max_age_days=LIMIT)
    return state, state.towers[2:]


def test_s401_ac3_fog_case_no_worth_range() -> None:
    """S401-AC3: no worth range gives a Masked range with a reason, no number."""
    _, (tower,) = fogged(company("cc", worth=False))
    assert tower.worth_range.is_fog() and tower.worth_range.reason
    assert tower.worth_range.low is None and tower.worth_range.high is None
    assert tower.mood.value == "masked" and tower.mood.reason == MOOD_PENDING
    assert tower.size.is_known() and tower.price.amount == "10"


def test_s401_ac3_fog_case_stale_price() -> None:
    """S401-AC3: a stale price: price and size are fog with a reason. Asleep is T8's."""
    _, (tower,) = fogged(company("cc", price_date=date(2026, 11, 20)))
    assert tower.price.amount is None
    assert tower.price.reason == "price is older than 5 days"
    assert tower.size.value == "unknown"
    assert tower.size.reason == "price is older than 5 days"
    assert not tower.worth_range.is_fog()


def test_s401_ac3_fog_case_stale_price_and_no_worth_range() -> None:
    """S401-AC3: both at once: each fog keeps its own reason."""
    _, (tower,) = fogged(company("cc", price_date=date(2026, 11, 20), worth=False))
    assert tower.price.amount is None and tower.price.reason
    assert tower.size.value == "unknown" and tower.size.reason
    assert tower.worth_range.is_fog() and tower.worth_range.reason
    assert tower.worth_range.reason != tower.price.reason


def test_s401_ac3_fog_case_no_statement() -> None:
    """S401-AC3: no statement: wall unsurveyed and size unknown, with reasons."""
    _, (tower,) = fogged(company("cc", statement=False))
    assert tower.wall.value == "unsurveyed" and tower.wall.reason
    assert tower.wall.source is None
    assert tower.size.value == "unknown"
    assert tower.size.reason == "no statement stored"
    assert tower.price.amount == "10"  # the price itself is stored and fresh


def test_s401_ac3_fog_case_no_price() -> None:
    """S401-AC3: no price: price and size unknown, never zero."""
    _, (tower,) = fogged(company("cc", price=None, price_date=None))
    assert tower.price.amount is None and tower.price.reason == "no price stored"
    assert tower.size.value == "unknown" and tower.size.reason == "no price stored"
    assert '"0"' not in tower.model_dump_json()


def test_s401_ac3_fog_case_stale_price_asleep_left_to_t8() -> None:
    """S401-AC3: until S501's rule, a stale price still has the stub's Masked mood."""
    _, (tower,) = fogged(company("cc", price_date=date(2026, 11, 20)))
    assert tower.mood.value == "masked" and tower.mood.reason == MOOD_PENDING


def test_s401_ac3_six_day_price_unpriced() -> None:
    """S401-AC3: a price 6 days old is over the 5-day limit; 5 days is still priced."""
    assert PRICE_AGE_LIMIT_DAYS == 5
    town = inputs(
        company("aa"),
        company("bb"),
        company("cc", price_date=date(2026, 11, 25)),  # 6 days
        company("dd", price_date=date(2026, 11, 26)),  # 5 days
    )
    state = build_world(town)  # the limit comes from the stub
    six, five = state.towers[2], state.towers[3]
    assert six.size.value == "unknown" and six.price.amount is None
    assert six.size.reason == "price is older than 5 days"
    assert five.size.is_known() and five.price.amount == "10"
    assert state.note.endswith("price is older than 5 days.")


def test_s401_ac3_mood_stub_is_masked_and_version_null() -> None:
    """S401-AC3: the mood stub says why, and names no rule version."""
    state = build_world(inputs(company("aa")))
    assert state.rules_version.mood is None
    assert state.towers[0].mood.reason == "Mr Market's mood rule is not built yet"


def test_s401_ac4_same_inputs_same_body_and_etag() -> None:
    """S401-AC4: the same inputs and rule versions give the same body and tag."""
    town = read_sample_inputs()
    a = build_world(town, max_age_days=LIMIT)
    b = build_world(read_sample_inputs(), max_age_days=LIMIT)
    assert a.model_dump_json() == b.model_dump_json()
    assert etag_for(a) == etag_for(b)
    other = build_world(inputs(company("aa", price="11")), max_age_days=LIMIT)
    assert etag_for(other) != etag_for(build_world(inputs(company("aa"))))


def test_s401_ac6_matches_reads_if_none_match() -> None:
    tag = '"w1-' + "ab" * 16 + '"'
    assert matches(tag, tag)
    assert not matches(None, tag)
    assert not matches("", tag)
    assert not matches("garbage", tag)
    assert not matches('"w1-other"', tag)
    assert matches(f"W/{tag}", tag)
    assert matches(f'"x", W/"y", {tag}', tag)
    assert matches("*", tag)
    assert matches(f'"x" ,  {tag}  ', tag)
