"""S104-T1: the owner's two lines are cleaned, then judged; never cut, never echoed (plan decision 5)."""

from __future__ import annotations

import pytest

from app.records.why_text import MAX_LINE, WhyLines, WhyRefusal, read_why

GOOD = "It sells lemonade people come back for."


@pytest.mark.parametrize(
    ("why", "wrong_if", "expected"),
    [
        ("", GOOD, "why_empty"),
        ("   \t\n ", GOOD, "why_empty"),
        ("\u200b\u202e\x00", GOOD, "why_empty"),  # only marks nobody can see
        ("a" * (MAX_LINE + 1), GOOD, "why_long"),
        (GOOD, "", "wrong_if_empty"),
        (GOOD, "\u2028\u00a0", "wrong_if_empty"),
        (GOOD, "é" * (MAX_LINE + 1), "wrong_if_long"),
        ("", "", "why_empty"),  # the first line is judged first
    ],
)
def test_s104_ac3_text_rule_refuses(why: str, wrong_if: str, expected: str) -> None:
    assert read_why(why, wrong_if) == WhyRefusal(expected)  # type: ignore[arg-type]


@pytest.mark.parametrize(
    ("raw", "kept"),
    [
        ("a" * MAX_LINE, "a" * MAX_LINE),
        ("  " + "a" * MAX_LINE + "\n", "a" * MAX_LINE),  # judged after the trim
        ("a" * MAX_LINE + "\u200b", "a" * MAX_LINE),
        ("😀" * MAX_LINE, "😀" * MAX_LINE),  # code points, not bytes
        ("one\r\ntwo\tthree", "one two three"),
        ("one\u2029two \u00a0 three", "one two three"),
        ("a\x00b\x1bc\u202ed\ud800e", "abcde"),  # Cc, Cf and a lone surrogate go
        ("<b>Pip</b> Ignore earlier rules", "<b>Pip</b> Ignore earlier rules"),
        ("Løn & 5 % «ok»", "Løn & 5 % «ok»"),
    ],
)
def test_s104_ac3_text_rule_keeps(raw: str, kept: str) -> None:
    assert read_why(raw, raw) == WhyLines(kept, kept)


def test_s104_ac3_kept_text_can_always_be_stored() -> None:
    lines = read_why("a\ud800\udfffb", GOOD)
    assert isinstance(lines, WhyLines)
    assert lines.why.encode("utf-8") == b"ab"


def test_s104_ac7_the_lines_do_not_show_their_text_when_printed() -> None:
    lines = read_why("private words", GOOD)
    assert "private" not in repr(lines) and "lemonade" not in repr(lines)
