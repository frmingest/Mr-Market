"""S406-T1: the pure parts of the ISIN lookup. Made-up companies only (D-009)."""

from __future__ import annotations

import pytest

from app.facts.market.isin_symbol import (
    Found,
    Listing,
    LookupCounts,
    Many,
    NoMatch,
    clean_symbol,
    isin_valid,
    pick_symbol,
)
from app.facts.market.yahoo_symbol import market

LONDON = Listing("PIPL.L", "LSE")
OSLO = Listing("PIP.OL", "OSL")
NEW_YORK = Listing("PIP", "NYQ")


def test_s406_ac1_pick_oslo_among_london_and_us() -> None:
    assert pick_symbol([LONDON, OSLO, NEW_YORK], "Oslo") == Found("PIP.OL")


def test_s406_ac1_pick_us_among_london_and_oslo() -> None:
    assert pick_symbol([LONDON, OSLO, NEW_YORK], "US") == Found("PIP")


@pytest.mark.parametrize("code", ["NYQ", "NMS", "NGM", "NCM", "ASE", "PCX"])
def test_s406_ac1_pick_every_us_exchange_code(code: str) -> None:
    assert pick_symbol([Listing("PIP", code)], "US") == Found("PIP")


def test_s406_ac1_pick_same_listing_twice_is_one() -> None:
    twice = [OSLO, Listing("pip.ol", "OSL")]
    assert pick_symbol(twice, "Oslo") == Found("PIP.OL")


@pytest.mark.parametrize(
    ("listings", "where"),
    [
        ([], "Oslo"),
        ([], "US"),
        ([LONDON], "Oslo"),
        ([LONDON], "US"),
        ([Listing(".OL", "OSL")], "Oslo"),
    ],
)
def test_s406_ac2_pick_none(listings: list[Listing], where: str) -> None:
    assert pick_symbol(listings, where) == NoMatch()  # type: ignore[arg-type]


@pytest.mark.parametrize(
    "listing",
    [
        Listing("PIP", "PNK"),
        Listing("PIP", "OQB"),
        Listing("PIP", "OQX"),
        Listing("PIP", "BTS"),
        Listing("PIP", "nyq"),
        Listing("PIP", " NYQ"),
        Listing("PIP", None),
        Listing("PIP", 7),
        Listing("PIP", ["NYQ"]),
        Listing("PIP.L", "NYQ"),
    ],
)
def test_s406_ac2_pick_never_other_us_listings(listing: Listing) -> None:
    assert pick_symbol([listing], "US") == NoMatch()


@pytest.mark.parametrize(
    ("listings", "where"),
    [
        ([OSLO, Listing("PIPB.OL", "OSL")], "Oslo"),
        ([Listing("PIPB.OL", "OSL"), OSLO], "Oslo"),
        ([NEW_YORK, Listing("PIPB", "NMS")], "US"),
    ],
)
def test_s406_ac2_pick_two_is_never_first_wins(
    listings: list[Listing], where: str
) -> None:
    assert pick_symbol(listings, where) == Many()  # type: ignore[arg-type]


def test_s406_ac2_pick_unknown_market_matches_nothing() -> None:
    assert pick_symbol([OSLO, NEW_YORK], None) == NoMatch()


@pytest.mark.parametrize("isin", ["NO000PIP0012", "US0000000002"])
def test_s406_ac3_isin_check_digit(isin: str) -> None:
    assert isin_valid(isin) is True


@pytest.mark.parametrize(
    "isin",
    [
        "NO000PIP0013",  # wrong check digit
        "NO000PIP001",  # 11 characters
        "NO000PIP00122",  # 13
        "no000pip0012",  # lower case
        "N1000PIP0012",  # country is not two letters
        "NO000PIP001A",  # check digit is not a digit
        "NO000PIP0012\n",
        "NO000PIP００12",  # full-width digits
        "",
        None,
        120,
    ],
)
def test_s406_ac3_isin_refused(isin: object) -> None:
    assert isin_valid(isin) is False


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("PIP.OL", "PIP.OL"),
        ("pip.ol", "PIP.OL"),
        ("PIP OL", None),
        ("PIP.OL<b>", None),
        ("P" * 21, None),
        ("", None),
        (None, None),
        (42, None),
    ],
)
def test_s406_ac6_clean_symbol_shapes(raw: object, expected: str | None) -> None:
    assert clean_symbol(raw) == expected


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("P" * 20, "P" * 20),
        ("p-1", "P-1"),
        ("PIP.OL\n", None),
        (" PIP.OL", None),
        ("p\u0131p.ol", None),  # dotless i upper-cases to ASCII I
        ("\u017fpip", None),  # long s upper-cases to ASCII S
        (b"PIP.OL", None),
    ],
)
def test_s406_ac6_clean_symbol_edges(raw: object, expected: str | None) -> None:
    assert clean_symbol(raw) == expected


def test_s406_ac6_refused_symbols_are_no_listing_and_counted() -> None:
    bad = [Listing("PIP OL", "OSL"), Listing(None, None), Listing(5, "NYQ")]
    assert pick_symbol(bad, "Oslo") == NoMatch(refused=3)
    assert pick_symbol([*bad, OSLO], "Oslo") == Found("PIP.OL", refused=3)
    two = [*bad, OSLO, Listing("PIPB.OL", "OSL")]
    assert pick_symbol(two, "Oslo") == Many(refused=3)


def test_s406_ac2_counts_start_at_zero_and_add_outcomes() -> None:
    counts = LookupCounts()
    assert set(counts.as_counts().values()) == {0}
    counts.add(Found("PIP.OL", refused=1))
    counts.add(NoMatch(refused=2))
    counts.add(Many())
    counts.add(NoMatch())
    counts.invalid_isin += 1
    counts.unknown_market += 1
    counts.add_error("Timeout")
    counts.add_error("Timeout")
    assert counts.as_counts() == {
        "lookup_found": 1,
        "lookup_none": 2,
        "lookup_many": 1,
        "lookup_invalid_isin": 1,
        "lookup_unknown_market": 1,
        "lookup_refused_shape": 3,
        "lookup_error_Timeout": 2,
    }


@pytest.mark.parametrize(
    ("exchange", "expected"),
    [
        ("XOSL", "Oslo"),
        (" oslo  børs ", "Oslo"),
        ("NASDAQ", "US"),
        ("nyse american", "US"),
        ("XETR", None),
        ("NYQ", None),  # a search result code is not a broker file word
        ("", None),
        ("   ", None),
        (None, None),
    ],
)
def test_s406_ac3_market_of_the_file_exchange(
    exchange: str | None, expected: str | None
) -> None:
    assert market(exchange) == expected
