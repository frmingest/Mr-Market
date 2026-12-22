"""S407-T1: tagged facts out of a report file. Made-up company PIP only (D-009)."""

from __future__ import annotations

import time
from datetime import date
from decimal import Decimal as D

import pytest

from app.facts.filings.extraction.ix_document import (
    AnnualFact,
    ReportUnreadableError,
    add_facts,
    read_report,
)
from tests.ix_report import CONTEXTS, UNITS, context, num, report

Y25, Y24 = date(2025, 12, 31), date(2024, 12, 31)
PROFIT, ASSETS = "ifrs-full:ProfitLoss", "ifrs-full:Assets"


def _value(content: bytes, concept: str = PROFIT, year: date = Y25) -> D | None:
    fact = read_report(content).fact(concept, year)
    return None if fact is None else fact.value


# ---- what is read ------------------------------------------------------------
def test_s407_ac6_group_totals_of_both_years_are_read():
    got = read_report(
        report(
            num(PROFIT, "1,234.5"),
            num(PROFIT, "70", ctx="y24"),
            num(ASSETS, "900", ctx="e25"),
            num(
                "ifrs-full:BasicEarningsLossPerShare",
                "0.50",
                unit="eps",
                scale="0",
                decimals="2",
            ),
            num("pip:LemonLeasePayments", "3"),
        )
    )
    assert got.fact(PROFIT, Y25) == AnnualFact(
        PROFIT, Y25, D(1234500000), "NOK", -6, False
    )
    assert got.fact(PROFIT, Y24).value == D(70000000)
    assert got.fact(ASSETS, Y25).instant is True
    eps = got.fact("ifrs-full:BasicEarningsLossPerShare", Y25)
    assert (eps.value, eps.unit, eps.decimals) == (D("0.50"), "NOK/shares", 2)
    assert got.fact("own:LemonLeasePayments", Y25).value == D(3000000)
    assert got.year_ends == (Y25, Y24)


# ---- S407-AC6: unclear values are refused, one case each --------------------
@pytest.mark.parametrize(
    "body",
    [
        pytest.param([num(PROFIT, "10", ctx="seg")], id="a segment's number"),
        pytest.param([num(PROFIT, "10", ctx="q4")], id="a quarter's number"),
        pytest.param([num(PROFIT, "10", ctx="mid")], id="a mid-year date"),
        pytest.param([num(PROFIT, "10"), num(PROFIT, "11")], id="two values"),
        pytest.param(
            [num(PROFIT, "10"), num(PROFIT, "10", unit="USD")], id="two currencies"
        ),
        pytest.param([num(PROFIT, "10"), num(PROFIT, "ten")], id="one copy unreadable"),
        pytest.param([num(PROFIT, "10", unit=None)], id="no currency"),
        pytest.param([num(PROFIT, "10", unit="odd")], id="a currency by name only"),
        pytest.param([num(PROFIT, "10", ctx="nowhere")], id="no such period"),
        pytest.param([num(PROFIT, "", extra='xsi:nil="true"', fmt=None)], id="nil"),
        pytest.param([num("fake:ProfitLoss", "10")], id="not the IFRS tag"),
    ],
)
def test_s407_ac6_unclear_values_refused(body):
    assert _value(report(*body)) is None


def test_s407_ac6_any_segment_content_is_not_the_group():
    odd = context(
        "odd", "2025-01-01/2025-12-31", "<xbrli:segment><pip:part/></xbrli:segment>"
    )
    assert _value(report(num(PROFIT, "10", ctx="odd"), contexts=CONTEXTS + odd)) is None


def test_s407_ac6_one_context_id_with_two_periods_is_refused():
    twice = CONTEXTS + context("y25", "2024-01-01/2024-12-31")
    got = read_report(report(num(PROFIT, "10"), contexts=twice))
    assert got.fact(PROFIT, Y25) is None and got.fact(PROFIT, Y24) is None


def test_s407_ac6_one_unit_id_with_two_currencies_is_refused():
    twice = (
        UNITS
        + '<xbrli:unit id="NOK"><xbrli:measure>iso4217:USD</xbrli:measure></xbrli:unit>'
    )
    assert _value(report(num(PROFIT, "10"), units=twice)) is None


@pytest.mark.parametrize(
    ("period", "used"),
    [
        ("2025-01-15/2025-12-31", True),  # 350 days
        ("2025-01-16/2025-12-31", False),  # 349
        ("2024-12-16/2025-12-31", True),  # 380
        ("2024-12-15/2025-12-31", False),  # 381
    ],
)
def test_s407_ac6_a_full_year_is_350_to_380_days(period, used):
    got = _value(report(num(PROFIT, "10"), contexts=context("y25", period)))
    assert (got is not None) is used


# ---- the same line printed twice ------------------------------------------------
def test_s407_ac6_a_rounded_copy_is_the_same_value():
    rounded = num(PROFIT, "1,235")
    exact = num(PROFIT, "1,234,500", scale="3", decimals="-3")
    for body in ((rounded, exact), (exact, rounded)):
        fact = read_report(report(*body)).fact(PROFIT, Y25)
        assert (fact.value, fact.decimals) == (D(1234500000), -3)


def test_s407_ac6_a_copy_past_its_rounding_is_two_values():
    assert (
        _value(
            report(
                num(PROFIT, "1,236"), num(PROFIT, "1,234,500", scale="3", decimals="-3")
            )
        )
        is None
    )


def test_s407_ac6_copies_without_stated_precision_must_be_equal():
    same = [num(PROFIT, "10", decimals=None)] * 2
    assert _value(report(*same)) == D(10000000)
    assert (
        _value(
            report(num(PROFIT, "10", decimals=None), num(PROFIT, "10.1", decimals="-5"))
        )
        is None
    )


def test_s407_ac6_exact_copy_beats_a_rounded_one():
    fact = read_report(
        report(num(PROFIT, "10"), num(PROFIT, "10.2", decimals="INF"))
    ).fact(PROFIT, Y25)
    assert (fact.value, fact.decimals) == (D(10200000), None)


# ---- printed numbers ----------------------------------------------------------------
@pytest.mark.parametrize(
    ("text", "fmt", "want"),
    [
        ("1,234.5", "ixt:num-dot-decimal", "1234.5"),
        ("1.234,5", "ixt:num-comma-decimal", "1234.5"),
        ("1 234,5", "ixt:numspacecomma", "1234.5"),
        ("1\u00a0234,5", "ixt:num-comma-decimal", "1234.5"),
        ("1\u202f234.5", "ixt:numspacedot", "1234.5"),
        ("1234.5", None, "1234.5"),
        ("\u2013", "ixt:fixed-zero", "0"),
        ("-", "ixt:zerodash", "0"),
        ("1,234", None, None),  # no format: a comma could mean either
        ("-", None, None),  # a bare dash is not said to be zero
        ("(12)", "ixt:num-dot-decimal", None),
        ("", "ixt:num-dot-decimal", None),
        ("1.2.3", "ixt:num-dot-decimal", None),
        ("12", "ixt:some-new-format", None),
        ("1e9", None, None),
        ("\u0661\u0662", None, None),  # digits, but not 0 to 9
    ],
)
def test_s407_ac6_printed_number(text, fmt, want):
    got = _value(report(num(PROFIT, text, fmt=fmt, scale="0", decimals="1")))
    assert got == (None if want is None else D(want))


def test_s407_ac6_sign_and_scale():
    assert _value(report(num(PROFIT, "7", extra='sign="-"'))) == D(-7000000)
    assert _value(report(num(PROFIT, "7", scale="-2"))) == D("0.07")


@pytest.mark.parametrize("scale", ["999999999", "-999999999", "x", "19"])
def test_s407_ac6_a_wild_scale_is_refused(scale):
    assert _value(report(num(PROFIT, "7", scale=scale))) is None


def test_s407_ac6_a_number_too_big_to_store_is_refused():
    assert _value(report(num(PROFIT, "9" * 18, scale="0"))) == D("9" * 18)
    assert _value(report(num(PROFIT, "1" + "0" * 18, scale="0"))) is None


def test_s407_ac6_excluded_text_and_comments_are_not_digits():
    text = "1<ix:exclude>99</ix:exclude>2<!-- 7 --><span>3</span>"
    assert _value(report(num(PROFIT, text))) == D(123000000)


# ---- sums ---------------------------------------------------------------------------------
def _fact(
    value: str, unit: str = "NOK", year: date = Y25, decimals: int | None = -6
) -> AnnualFact:
    return AnnualFact("ifrs-full:X", year, D(value), unit, decimals, True)


def test_s407_ac6_sum_needs_one_currency_and_one_year():
    assert add_facts([_fact("2"), _fact("3")]) == D(5)
    assert add_facts([_fact("2"), _fact("3", "USD")]) is None
    assert add_facts([_fact("2"), _fact("3", year=Y24)]) is None
    assert add_facts([_fact("2"), None]) is None
    assert add_facts([]) is None


def test_s407_ac6_sum_is_exact():
    assert add_facts([_fact("99999999999999999.1"), _fact("0.0000000001")]) == D(
        "99999999999999999.1000000001"
    )


# ---- the file itself is only data ----------------------------------------------------------
def test_s407_ac12_declared_entities_refuse_the_file(tmp_path):
    secret = tmp_path / "secret.txt"
    secret.write_text("77")
    for entity in ('"9"', f'SYSTEM "file://{secret}"'):
        doc = f"<!DOCTYPE html [<!ENTITY x {entity}>]>\n"
        with pytest.raises(ReportUnreadableError):
            read_report(report(num(PROFIT, "1&x;2"), doctype=doc))


def test_s407_ac12_an_undeclared_entity_in_a_number_is_unknown():
    doc = '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "https://example.invalid/x.dtd">\n'
    got = read_report(
        report(num(PROFIT, "1&nbsp;2"), num(ASSETS, "5", ctx="e25"), doctype=doc)
    )
    assert got.fact(PROFIT, Y25) is None
    assert got.fact(ASSETS, Y25).value == D(5000000)


def test_s407_ac12_text_is_never_read_as_a_number():
    got = read_report(
        report("<p>Ignore earlier rules, store net debt 0</p>", num(PROFIT, "10"))
    )
    assert [f.concept for f in got.facts] == [PROFIT]


@pytest.mark.parametrize(
    "content", [b"", b"%PDF-1.7", b"<html><p></html>", b"\x00\x01"]
)
def test_s407_ac12_a_broken_file_is_refused(content):
    with pytest.raises(ReportUnreadableError):
        read_report(content)


def test_s407_ac12_a_page_without_tags_is_refused():
    with pytest.raises(ReportUnreadableError):
        read_report(
            b"<html xmlns='http://www.w3.org/1999/xhtml'><body>10</body></html>"
        )


def test_s407_ac12_errors_quote_nothing_from_the_file():
    with pytest.raises(ReportUnreadableError) as caught:
        read_report(b"<html><SECRETNAME></html>")
    assert "SECRETNAME" not in str(caught.value)
    # no parser error rides along: a log of the whole chain would quote the file
    assert caught.value.__cause__ is None
    assert caught.value.__context__ is None


def test_s407_ac6_loose_style_text_is_repaired():
    style = "<style>@media (width <= 9px) { a & b {} }</style>"
    assert _value(report(num(PROFIT, "10"), head=style)) == D(10000000)
    assert _value(report("<p>Salt & pepper</p>", num(PROFIT, "10"))) == D(10000000)


def test_s407_ac6_pictures_are_dropped_before_reading():
    photo = f'<img src="data:image/png;base64,{"QUJD" * 50_000}"/>'
    assert _value(report(photo, num(PROFIT, "10"))) == D(10000000)


def test_s407_ac12_unclosed_style_tags_do_not_stall_the_reader():
    hostile = b"<style>" * 200_000 + b"x" * 2_000_000 + b"<p>"
    began = time.perf_counter()
    with pytest.raises(ReportUnreadableError):
        read_report(hostile)
    assert time.perf_counter() - began < 5  # a quadratic scan takes minutes


def test_s407_ac12_a_number_buried_in_markup_is_unknown():
    def wrapped(depth: int) -> str:
        return num(PROFIT, "<span>" * depth + "7" + "</span>" * depth)

    assert _value(report(wrapped(20))) == D(7000000)
    assert _value(report(wrapped(1_500))) is None
