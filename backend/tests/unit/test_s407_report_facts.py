"""S407-T1: tagged facts out of a report file. Made-up company PIP only (D-009)."""

from __future__ import annotations

import time
import tracemalloc
from datetime import date
from decimal import Decimal as D

import pytest

from app.facts.filings.extraction.ix_document import (
    AnnualFact,
    ReportUnreadableError,
    add_facts,
    read_report,
)
from tests.ix_report import CONTEXTS, IFRS, UNITS, context, num, report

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


@pytest.mark.parametrize(
    "segment",
    [
        "<xbrli:segment>Lemonade</xbrli:segment>",
        "<segment><pip:part/></segment>",
        "<xbrli:scenario><pip:part/></xbrli:scenario>",
    ],
)
def test_s407_ac6_a_segment_in_any_shape_is_not_the_group(segment):
    odd = context("odd", "2025-01-01/2025-12-31", segment)
    body = num(PROFIT, "10", ctx="odd")
    assert _value(report(body, contexts=CONTEXTS + odd)) is None


@pytest.mark.parametrize("ctx", ["seg", "q4"])
def test_s407_ac6_the_group_total_stands_beside_other_numbers(ctx):
    got = _value(report(num(PROFIT, "99", ctx=ctx), num(PROFIT, "10")))
    assert got == D(10000000)


def test_s407_ac6_a_date_is_written_in_full():
    for period in ("20250101/20251231", "2025-W01-3/2025-W52-3"):
        contexts = CONTEXTS + context("odd", period)
        body = num(PROFIT, "10", ctx="odd")
        assert _value(report(body, contexts=contexts)) is None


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


def test_s407_ac6_a_copy_rounds_by_half_a_unit_at_most():
    for text, same in (("1,234,500", True), ("1,234,400", False)):
        fine = num(PROFIT, text, scale="3", decimals="-3")
        got = _value(report(fine, num(PROFIT, "1,235")))
        assert (got is not None) is same


def test_s407_ac6_rounding_past_a_trillion_is_not_believed():
    body = [num(PROFIT, "10"), num(PROFIT, "0", decimals="-13")]
    assert _value(report(*body)) is None


def test_s407_ac6_copies_without_stated_precision_must_be_equal():
    same = [num(PROFIT, "10", decimals=None)] * 2
    assert _value(report(*same)) == D(10000000)
    assert (
        _value(
            report(num(PROFIT, "10", decimals=None), num(PROFIT, "10.1", decimals="-5"))
        )
        is None
    )


def test_s407_ac6_two_rounded_copies_must_agree_with_each_other():
    fine = num(PROFIT, "1,234.5", decimals="-5")
    got = _value(report(fine, num(PROFIT, "1,234"), num(PROFIT, "1,235")))
    assert got is None


@pytest.mark.parametrize(
    ("text", "decimals"),
    [("99", "-99"), ("1,600", "-9"), ("10.4", "-6")],
)
def test_s407_ac6_a_copy_not_rounded_as_it_says_is_another_value(text, decimals):
    body = [num(PROFIT, "10", decimals="-5"), num(PROFIT, text, decimals=decimals)]
    assert _value(report(*body)) is None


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
        (
            "1,5",
            "ixt:num-dot-decimal",
            None,
        ),  # the other mark, or a short group: unknown
        ("1,5", "ixt:numspacedot", None),
        ("1,500", "ixt:numspacedot", None),
        ("1.5", "ixt:num-comma-decimal", None),
        ("1.5", "ixt:numspacecomma", None),
        ("12,34", "ixt:numcommadot", None),
        ("1 234", "ixt:numcommadot", None),
        ("1.234", "ixt:numcomma", None),
        ("1234,5", "ixt:numcomma", "1234.5"),
        ("1.234.567", "ixt:numdotcomma", "1234567"),
        ("1,234 567", "ixt:num-dot-decimal", None),
        ("1'234.5", "ixt:num-dot-decimal-apos", "1234.5"),
        ("1'234.5", "ixt:num-dot-decimal", None),
        ("12345678.9", "ixt:num-dot-decimal", "12345678.9"),
        (".5", "ixt:num-dot-decimal", "0.5"),
        ("0,125", "ixt:num-dot-decimal", None),  # nobody groups after a zero
        ("12", "ixt:zerodash", None),
        ("12", "ixt:numdash", None),
        ("nil", "ixt:fixed-zero", "0"),
        ("\u0661\u0662", None, None),  # digits, but not 0 to 9
    ],
)
def test_s407_ac6_printed_number(text, fmt, want):
    got = _value(report(num(PROFIT, text, fmt=fmt, scale="0", decimals="1")))
    assert got == (None if want is None else D(want))


def test_s407_ac6_sign_and_scale():
    assert _value(report(num(PROFIT, "7", extra='sign="-"'))) == D(-7000000)
    assert _value(report(num(PROFIT, "7", scale="-2"))) == D("0.07")


@pytest.mark.parametrize("scale", ["999999999", "-999999999", "x", "19", ""])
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


OUTSIDE = '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "https://example.invalid/x.dtd">\n'


def test_s407_ac12_the_standard_named_spaces_are_spaces():
    for doctype in (OUTSIDE, ""):
        got = _value(report(num(PROFIT, "1&nbsp;200"), doctype=doctype))
        assert got == D(1200000000)


def test_s407_ac12_an_undeclared_entity_refuses_the_file():
    # lxml drops it from an attribute without a word: scale="1&s;" would read as scale 1
    for body in (num(PROFIT, "1&s;2"), num(PROFIT, "10", scale="1&s;")):
        with pytest.raises(ReportUnreadableError):
            read_report(report(body, doctype=OUTSIDE))


@pytest.mark.parametrize(
    "doctype",
    [
        '<!DOCTYPE html [<!ATTLIST ix:nonFraction sign CDATA "-">]>',
        '<!DOCTYPE html [<!ATTLIST ix:nonFraction foo CDATA "9">]>',
        '<!DOCTYPE html SYSTEM "a>b" [<!ATTLIST ix:nonFraction sign CDATA "-">]>',
        "<!DOCTYPE html SYSTEM 'a\"b' [ ]>",
        '<!DOCTYPE a><!DOCTYPE html [<!ATTLIST ix:nonFraction sign CDATA "-">]>',
        '<!--<!DOCTYPE a>--><!DOCTYPE html [<!ATTLIST ix:nonFraction sign CDATA "-">]>',
    ],
)
def test_s407_ac12_a_file_with_its_own_declarations_is_refused(doctype):
    with pytest.raises(ReportUnreadableError):
        read_report(report(num(PROFIT, "10"), doctype=doctype))


def test_s407_ac12_only_plain_text_encodings_are_read():
    text = report(num(PROFIT, "10")).decode()
    assert _value(text.encode("utf-8-sig")) == D(10000000)
    latin = text.replace("UTF-8", "ISO-8859-1").encode("latin-1")
    assert _value(latin) == D(10000000)
    far = text.replace("encoding=", " " * 400 + "encoding=")
    with pytest.raises(ReportUnreadableError):
        read_report(far.replace("UTF-8", "UTF-7").encode("utf-7"))
    for name in ("UTF-16", "UTF-7"):
        with pytest.raises(ReportUnreadableError):
            read_report(text.replace("UTF-8", name).encode(name))


def test_s407_ac12_an_undeclared_entity_is_found_behind_other_warnings():
    noise = '<p xml:space="x"/>' * 300  # libxml2 stops reporting warnings after 100
    with pytest.raises(ReportUnreadableError):
        read_report(report(noise, num(PROFIT, "5", scale="&s;"), doctype=OUTSIDE))


def test_s407_ac12_a_document_type_cannot_be_pieced_together():
    split = '<!DOC<!DOCTYPE a>TYPE html [<!ATTLIST ix:nonFraction sign CDATA "-">]>'
    with pytest.raises(ReportUnreadableError):
        read_report(report(num(PROFIT, "10"), doctype=split))


def test_s407_ac12_many_namespaces_do_not_stall_the_reader():
    names = " ".join(f'xmlns:n{i}="urn:{i}"' for i in range(16_000))
    content = report(f"<div {names}>" + num(PROFIT, "10") * 16_000 + "</div>")
    began = time.perf_counter()
    assert _value(content) == D(10000000)
    assert time.perf_counter() - began < 5  # took 31 s when looked up for each fact


def test_s407_ac12_names_on_every_level_are_refused():
    names = " ".join(f'xmlns:n{i}="urn:{i}"' for i in range(200))
    nested = f"<div {names}>" * 501 + num(PROFIT, "10") + "</div>" * 501
    with pytest.raises(ReportUnreadableError):
        read_report(report(nested))


@pytest.mark.parametrize(
    ("start", "end"), [("<!--", "-->"), ("<![CDATA[", "]]>"), ("<?x ", "?>")]
)
def test_s407_ac12_a_document_type_inside_the_page_refuses_the_file(start, end):
    # taking it out would eat the end mark, and the digits after it: 100 would read as 1
    hidden = (
        f"1<ix:exclude>{start}<!DOCTYPE{end}</ix:exclude>00"
        f"<ix:exclude>{start}>{end}</ix:exclude>"
    )
    with pytest.raises(ReportUnreadableError):
        read_report(report(num(PROFIT, hidden)))


def test_s407_ac12_a_comment_before_the_document_type_is_fine():
    before = "<!-- made by PIP --><?pip x?>\n" + OUTSIDE
    assert _value(report(num(PROFIT, "10"), doctype=before)) == D(10000000)


def test_s407_ac12_the_repair_never_hides_a_number():
    # escaping the block would turn the 99 into plain text and hide the conflict
    hidden = "<style>" + num(PROFIT, "99") + "</style>"
    with pytest.raises(ReportUnreadableError):
        read_report(report("<p>Salt & pepper</p>", hidden, num(PROFIT, "10")))


def test_s407_ac6_a_prefix_means_what_it_means_at_that_place():
    other = f'<div xmlns:ifrs-full="urn:x">{num(PROFIT, "99")}</div>'
    assert _value(report(other, num(PROFIT, "10"))) == D(10000000)
    renamed = f'<div xmlns:i="{IFRS}">{num("i:ProfitLoss", "10")}</div>'
    assert _value(report(renamed)) == D(10000000)


def test_s407_ac12_a_period_inside_a_period_is_refused():
    nested = context("y25", "2025-01-01/2025-12-31").replace(
        "</xbrli:context>", context("in", "2025-12-31") + "</xbrli:context>"
    )
    with pytest.raises(ReportUnreadableError):
        read_report(report(num(PROFIT, "10"), contexts=nested))


def test_s407_ac12_an_open_document_type_does_not_eat_memory():
    tracemalloc.start()
    with pytest.raises(ReportUnreadableError):
        read_report(b"<!DOCTYPE " + b"x" * 5_000_000)
    peak = tracemalloc.get_traced_memory()[1]
    tracemalloc.stop()
    assert peak < 60_000_000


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
    assert _value(report(num(PROFIT, "10"), head="<style/>" + style)) == D(10000000)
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
