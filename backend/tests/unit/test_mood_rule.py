"""S501-T1: the mood rule (mood_v1). Pip's range is 8, 10, 12 COIN; today is 2026-12-01."""

from __future__ import annotations

import ast
import itertools
from dataclasses import replace
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

import pytest

from app.engine.tables import mood_v1 as table
from app.engine.world_rules import mood_v1 as rule
from app.engine.world_rules.mood_v1 import MoodInputs, PriceInput, RangeInput, mood_for

TODAY = date(2026, 12, 1)
D = Decimal
PIP = RangeInput(D(8), D(10), D(12), "COIN", TODAY - timedelta(days=1))
PRICE = PriceInput(D(10), "COIN", TODAY)
PIP_IN = MoodInputs(PIP, PRICE)
FOG = {"masked", "asleep"}


def at(price, rng=PIP, today=TODAY, cur="COIN", when=TODAY):
    return mood_for(MoodInputs(rng, PriceInput(price, cur, when)), today)


def with_range(**kw):
    return MoodInputs(replace(PIP, **kw), PRICE)


def with_price(**kw):
    return MoodInputs(PIP, replace(PRICE, **kw))


def moods(rng, prices):
    return [at(D(p), rng).mood for p in prices]


# ---- AC2, AC17: the four moods -------------------------------------------------


def test_s501_ac2_four_moods_at_edges():
    got = moods(PIP, ["7.99", "8", "9.99", "10", "11.99", "12", "12.01"])
    assert got == ["gloomy", "glum", "glum", "cheery", "cheery", "cheery", "giddy"]


def test_s501_ac2_four_moods_carry_older_date_and_no_reason():
    r = at(D(9))
    assert (r.mood, r.reason, r.as_of) == ("glum", None, PIP.as_of)


@pytest.mark.parametrize(
    ("edges", "want"),
    [
        ((10, 10, 12), ["gloomy", "cheery", "cheery"]),
        ((8, 10, 10), ["glum", "cheery", "giddy"]),
        ((10, 10, 10), ["gloomy", "cheery", "giddy"]),
    ],
)
def test_s501_ac17_equal_edges(edges, want):
    low, mid, high = (D(e) for e in edges)
    rng = replace(PIP, low=low, middle=mid, high=high)
    assert moods(rng, ["9.99", "10", "10.01"]) == want


# ---- AC18: the first fog row wins ----------------------------------------------

# Each breaker turns one row on; the others stay sound.
BREAKERS = {
    1: lambda i: MoodInputs(None, i.price),
    2: lambda i: MoodInputs(replace(i.range, low=None), i.price),
    3: lambda i: MoodInputs(replace(i.range, currency="XYZ"), i.price),
    4: lambda i: MoodInputs(replace(i.range, low=D(11)), i.price),
    5: lambda i: MoodInputs(replace(i.range, as_of=None), i.price),
    6: lambda i: MoodInputs(i.range, replace(i.price, currency="NOK")),
    7: lambda i: MoodInputs(i.range, replace(i.price, as_of=None)),
    8: lambda i: MoodInputs(i.range, replace(i.price, as_of=TODAY - timedelta(days=6))),
}
ROW_MOOD = {
    1: "masked",
    2: "masked",
    3: "masked",
    4: "masked",
    5: "masked",
    6: "masked",
}
ROW_MOOD |= {7: "asleep", 8: "asleep"}
ROW_REASON = {
    1: "No worth guess yet",
    2: "Worth guess not usable",
    3: "Worth currency unknown",
    4: "Worth guesses are not low to high",
    5: "Worth guess date not stored",
    6: "Price and worth are in different currencies",
    7: "Price date not stored",
    8: "Price is 6 days old",
}


@pytest.mark.parametrize("row", range(1, 9))
def test_s501_ac18_each_row_alone(row):
    r = mood_for(BREAKERS[row](PIP_IN), TODAY)
    assert (r.mood, r.reason, r.as_of) == (ROW_MOOD[row], ROW_REASON[row], None)


def test_s501_ac18_every_possible_pair_lowest_wins():
    pairs = list(itertools.combinations(range(1, 9), 2))
    assert len(pairs) == 28
    for low_row, high_row in pairs:
        # row 1 drops the range, so it is applied last
        inputs = BREAKERS[low_row](BREAKERS[high_row](PIP_IN))
        r = mood_for(inputs, TODAY)
        assert r.reason == ROW_REASON[low_row], (low_row, high_row, r)
        assert r.mood == ROW_MOOD[low_row]


def test_s501_ac18_row_6_needs_a_usable_price():
    # A bad price with a different currency is row 7, not row 6.
    r = mood_for(with_price(amount=D(0), currency="NOK"), TODAY)
    assert r.reason == "No price yet"
    r = mood_for(with_price(amount=D(9), currency="  "), TODAY)
    assert r.reason == "Price currency unknown"


def test_s501_ac18_fog_never_a_mood():
    for row in range(1, 9):
        assert mood_for(BREAKERS[row](PIP_IN), TODAY).mood in FOG


def test_s501_ac18_withheld_range_masked():
    r = mood_for(with_range(withheld=True), TODAY)
    assert (r.mood, r.reason) == ("masked", "No worth guess yet")


# ---- AC19: ages ----------------------------------------------------------------


def test_s501_ac19_price_age_edges():
    assert at(D(10), when=TODAY - timedelta(days=5)).mood == "cheery"
    r = at(D(10), when=TODAY - timedelta(days=6))
    assert (r.mood, r.reason) == ("asleep", "Price is 6 days old")


def test_s501_ac19_range_age_edges():
    ok = mood_for(with_range(as_of=TODAY - timedelta(days=180)), TODAY)
    assert ok.mood == "cheery"
    r = mood_for(with_range(as_of=TODAY - timedelta(days=181)), TODAY)
    assert (r.mood, r.reason) == ("masked", "Worth guess is 181 days old")


def test_s501_ac19_undated_price_row_7():
    r = mood_for(with_price(as_of=None), TODAY)
    assert (r.mood, r.reason) == ("asleep", "Price date not stored")


def test_s501_ac19_undated_range_row_5():
    r = mood_for(with_range(as_of=None), TODAY)
    assert (r.mood, r.reason) == ("masked", "Worth guess date not stored")


def test_s501_ac19_dated_tomorrow():
    tomorrow = TODAY + timedelta(days=1)
    r = mood_for(with_price(as_of=tomorrow), TODAY)
    assert (r.mood, r.reason) == ("asleep", "Price dated after today")
    r = mood_for(with_range(as_of=tomorrow), TODAY)
    assert (r.mood, r.reason) == ("masked", "Worth guess dated after today")


def test_s501_ac19_as_of_is_the_older_date():
    price_older = mood_for(with_price(as_of=TODAY - timedelta(days=3)), TODAY)
    assert price_older.as_of == TODAY - timedelta(days=3)
    range_older = mood_for(with_range(as_of=TODAY - timedelta(days=100)), TODAY)
    assert range_older.as_of == TODAY - timedelta(days=100)


def test_s501_ac19_same_answer_whatever_the_clock():
    src = Path(rule.__file__).read_text()
    banned = {
        "today",
        "now",
        "utcnow",
        "time",
        "monotonic",
        "perf_counter",
        "localtime",
    }
    for node in ast.walk(ast.parse(src)):
        if isinstance(node, ast.Call):
            f = node.func
            name = f.attr if isinstance(f, ast.Attribute) else getattr(f, "id", "")
            assert name not in banned, name
    # the rule imports no clock module
    mods = {
        n.module if isinstance(n, ast.ImportFrom) else a.name
        for n in ast.walk(ast.parse(src))
        if isinstance(n, ast.Import | ast.ImportFrom)
        for a in getattr(n, "names", [])
    }
    assert "time" not in mods and "app.schemas.world_v1" not in mods
    later = date(2030, 1, 1)
    rng = replace(PIP, as_of=later)
    assert at(D(10), rng, today=later, when=later).mood == "cheery"


# ---- AC20: bad numbers and currencies ------------------------------------------

BAD = [None, "", "abc", "NaN", "0", "-1", D(0), D(-1)]


@pytest.mark.parametrize("bad", BAD)
@pytest.mark.parametrize("field", ["low", "middle", "high"])
def test_s501_ac20_bad_range_value_row_2(bad, field):
    r = mood_for(with_range(**{field: bad}), TODAY)
    assert (r.mood, r.reason) == ("masked", "Worth guess not usable")


@pytest.mark.parametrize("bad", BAD)
def test_s501_ac20_bad_price_row_7(bad):
    r = mood_for(with_price(amount=bad), TODAY)
    assert (r.mood, r.reason) == ("asleep", "No price yet")


@pytest.mark.parametrize(
    "bad", ["NaN", "sNaN", "Infinity", "-Infinity", D("Infinity"), D("sNaN"), D("NaN")]
)
def test_s501_ac20_infinity_and_snan_not_usable(bad):
    assert mood_for(with_price(amount=bad), TODAY).reason == "No price yet"
    assert mood_for(with_range(high=bad), TODAY).reason == "Worth guess not usable"


def test_s501_ac20_1e3_is_1000():
    r = mood_for(with_range(high="1e3"), TODAY)
    assert r.mood == "cheery"
    assert at("1e3", replace(PIP, high="1e3")).mood == "cheery"
    assert at("1000.01", replace(PIP, high="1e3")).mood == "giddy"
    assert at("1e999999").reason == "No price yet"


@pytest.mark.parametrize("bad", ["-0", "0.0", "-0.0", D("-0"), D("0.0")])
def test_s501_ac20_minus_zero_and_0_0_not_usable(bad):
    assert mood_for(with_price(amount=bad), TODAY).reason == "No price yet"
    assert mood_for(with_range(low=bad), TODAY).reason == "Worth guess not usable"


@pytest.mark.parametrize(
    "bad",
    [" 1 ", "1\n", " 1", "1_000", "١", "1٠", 1.5, True, 10, "0x1", "1,5", "1 000"],
)
def test_s501_ac20_padded_underscore_non_ascii_float_bool_refused(bad):
    assert mood_for(with_price(amount=bad), TODAY).reason == "No price yet"
    assert mood_for(with_range(middle=bad), TODAY).reason == "Worth guess not usable"


def test_s501_ac20_string_amounts_are_exact():
    assert at("9.5").mood == "glum"
    assert at("+10.0").mood == "cheery"
    assert at(".5").mood == "gloomy"
    assert at("5.").mood == "gloomy"


def test_s501_ac20_disordered_row_4():
    rng = replace(PIP, low=D(11), middle=D(10), high=D(12))
    r = at(D(10), rng)
    assert (r.mood, r.reason) == ("masked", "Worth guesses are not low to high")
    rng = replace(PIP, low=D(8), middle=D(13), high=D(12))
    assert at(D(10), rng).reason == "Worth guesses are not low to high"


def test_s501_ac20_coin_and_nok_give_a_mood():
    assert at(D(9)).mood == "glum"
    nok = replace(PIP, currency="NOK")
    assert at(D(9), nok, cur="NOK").mood == "glum"


@pytest.mark.parametrize(
    "cur", ["EUR", "USD", "NOK", "GBP", "XCG", "ZWG", "SLE", "VED", "COIN"]
)
def test_s501_ac20_eur_accepted_bgn_cnh_masked(cur):
    rng = replace(PIP, currency=cur)
    assert at(D(9), rng, cur=cur).mood == "glum"


@pytest.mark.parametrize(
    "cur", ["BGN", "CNH", "XAU", "HRK", "ANG", "ZWL", "XXX", "XTS", "XDR", "BOV"]
)
def test_s501_ac20_bgn_cnh_xau_masked(cur):
    rng = replace(PIP, currency=cur)
    r = at(D(9), rng, cur=cur)
    assert (r.mood, r.reason) == ("masked", "Worth currency unknown")


@pytest.mark.parametrize(
    "cur", ["XYZ", "", "  ", None, " NOK", "nok", "GBX", 3, "NOK "]
)
def test_s501_ac20_unknown_withdrawn_or_metal_currency_row_3(cur):
    r = mood_for(with_range(currency=cur), TODAY)
    assert (r.mood, r.reason) == ("masked", "Worth currency unknown")


def test_s501_ac20_usd_price_on_nok_range_row_6():
    nok = replace(PIP, currency="NOK")
    r = at(D(9), nok, cur="USD")
    assert (r.mood, r.reason) == (
        "masked",
        "Price and worth are in different currencies",
    )


def test_s501_ac20_price_currency_unknown_row_6():
    for cur in ("XYZ", "", "   ", None, "coin"):
        r = at(D(9), cur=cur)
        assert (r.mood, r.reason) == ("masked", "Price currency unknown")


def test_s501_ac20_zero_usd_price_row_7():
    nok = replace(PIP, currency="NOK")
    r = at(D(0), nok, cur="USD")
    assert (r.mood, r.reason) == ("asleep", "No price yet")


def test_s501_ac20_no_price_empty_currency_row_7():
    r = mood_for(MoodInputs(PIP, None), TODAY)
    assert (r.mood, r.reason) == ("asleep", "No price yet")
    r = mood_for(with_price(amount=None, currency=""), TODAY)
    assert r.reason == "No price yet"


def test_s501_ac20_no_rounding_9_9999999_glum():
    assert at("9.9999999").mood == "glum"
    assert at(D("9.9999999")).mood == "glum"
    assert at("12.0000001").mood == "giddy"
    assert at("7.9999999").mood == "gloomy"


def test_s501_ac20_no_float():
    for path in (rule.__file__, table.__file__):
        for node in ast.walk(ast.parse(Path(path).read_text())):
            assert not (
                isinstance(node, ast.Constant) and isinstance(node.value, float)
            )
            assert not (isinstance(node, ast.Name) and node.id == "float")
            assert not isinstance(node, ast.Div)


# ---- the table -----------------------------------------------------------------


def test_s501_ac20_table_values():
    assert table.MOOD_RULES_VERSION == "mood_v1"
    assert table.MOOD_VALUES == (
        "gloomy",
        "glum",
        "cheery",
        "giddy",
        "masked",
        "asleep",
    )
    assert table.RANGE_AGE_LIMIT_DAYS == 180
    assert table.PRICE_AGE_LIMIT_DAYS == 5
    assert table.MAX_ADJUSTED_EXPONENT == 30
    assert isinstance(table.ACCEPTED_CURRENCIES, frozenset)
    assert "COIN" in table.ACCEPTED_CURRENCIES and "EUR" in table.ACCEPTED_CURRENCIES
    assert (
        not {
            "BGN",
            "HRK",
            "ANG",
            "ZWL",
            "CNH",
            "XAU",
            "XAG",
            "XPT",
            "XPD",
            "XXX",
            "XTS",
        }
        & table.ACCEPTED_CURRENCIES
    )
    assert {"XCG", "ZWG", "SLE", "VED"} <= table.ACCEPTED_CURRENCIES
    assert all(
        len(c) == 3 and c.isupper() for c in table.ACCEPTED_CURRENCIES - {"COIN"}
    )
    assert "ISO 4217" in Path(table.__file__).read_text()
