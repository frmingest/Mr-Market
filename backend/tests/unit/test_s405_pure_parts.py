"""S405-T1: the pure parts. Made-up tickers only (D-009)."""

from __future__ import annotations

import math
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest

from app.facts.market.close_batch import (
    Bar,
    Close,
    Empty,
    Failed,
    clean_price,
    clean_rate,
    currency_matches,
    judge_batch,
    last_closed_bar,
)
from app.facts.market.fx_pick import FxRate, pick_rate
from app.facts.market.oslo_clock import oslo_offset_hours, price_day, run_slot


def _utc(y, mo, d, h, mi=0):
    return datetime(y, mo, d, h, mi, tzinfo=UTC)


# ---- AC2 -------------------------------------------------------------------
def test_s405_ac2_run_day_and_price_day():
    jan = _utc(2027, 1, 11, 17, 30)  # Monday 18:30 Oslo, UTC+1
    jul = _utc(2027, 7, 16, 16, 30)  # Friday 18:30 Oslo, UTC+2
    assert oslo_offset_hours(jan) == 1 and oslo_offset_hours(jul) == 2
    assert run_slot(jan) == 1 and price_day(jan) == date(2027, 1, 11)
    assert run_slot(jul) == 1 and price_day(jul) == date(2027, 7, 16)
    assert run_slot(_utc(2027, 1, 16, 17, 30)) is None  # Saturday
    assert run_slot(_utc(2027, 1, 17, 17, 30)) is None  # Sunday
    assert run_slot(_utc(2027, 1, 11, 18, 30)) == 2  # 19:30 Oslo retry slot
    assert run_slot(_utc(2027, 1, 11, 16, 30)) is None  # 17:30 Oslo
    assert run_slot(_utc(2027, 1, 11, 19, 30)) is None  # 20:30 Oslo


def test_s405_ac2_start_hours_cover_both_seasons():
    # Railway starts at 16:30, 17:30, 18:30 UTC; exactly 18:30 and 19:30 Oslo run, all year.
    for d in (date(2027, 1, 11), date(2027, 7, 12)):
        slots = [run_slot(_utc(d.year, d.month, d.day, h, 30)) for h in (16, 17, 18)]
        assert sorted(s for s in slots if s) == [1, 2]


def test_s405_ac2_dst_edges():
    # 2027: summer time from Sun 28 March 01:00 UTC to Sun 31 October 01:00 UTC.
    assert oslo_offset_hours(_utc(2027, 3, 28, 0, 59)) == 1
    assert oslo_offset_hours(_utc(2027, 3, 28, 1, 0)) == 2
    assert oslo_offset_hours(_utc(2027, 10, 31, 0, 59)) == 2
    assert oslo_offset_hours(_utc(2027, 10, 31, 1, 0)) == 1


def test_s405_ac2_rule_matches_zoneinfo():
    zoneinfo = pytest.importorskip("zoneinfo")
    try:
        tz = zoneinfo.ZoneInfo("Europe/Oslo")
    except zoneinfo.ZoneInfoNotFoundError:
        pytest.skip("no zone files here")
    t = _utc(2026, 1, 1, 0)
    while t.year < 2041:
        assert (
            oslo_offset_hours(t)
            == tz.utcoffset(t.astimezone(tz).replace(tzinfo=tz)).seconds // 3600
        )
        t += timedelta(hours=1, minutes=13)


# ---- AC5 / AC4 verdict -----------------------------------------------------
_C = Close(Decimal("1.5"), "NOK", date(2027, 1, 12))


def test_s405_ac5_unknown_ticker_not_outage():
    v = judge_batch({"PIP.OL": _C, "DEMO2": Empty()})
    assert v.outage is False and v.priced == ["PIP.OL"] and v.unknown == ["DEMO2"]
    assert v.failed == []


def test_s405_ac5_all_empty_is_outage():
    v = judge_batch({"A": Empty(), "B": Empty()})
    assert v.outage is True and v.priced == []


def test_s405_ac5_nothing_asked_is_no_outage():
    v = judge_batch({})
    assert v.outage is False


def test_s405_ac4_rate_limit_is_outage_other_error_fails_run():
    v = judge_batch({"A": _C, "B": Failed("RateLimited", rate_limited=True)})
    assert v.outage is True
    v = judge_batch({"A": _C, "B": Failed("KeyError")})
    assert v.outage is False and v.failed == ["B"] and v.error_counts == {"KeyError": 1}
    assert v.run_failed is True
    assert judge_batch({"A": _C}).run_failed is False


# ---- AC6 -------------------------------------------------------------------
def test_s405_ac6_pence_is_a_mismatch():
    assert currency_matches("NOK", "NOK")
    assert not currency_matches("EUR", "NOK")
    assert not currency_matches("GBp", "GBP")
    assert not currency_matches(None, "NOK")
    assert not currency_matches("NOK", None)


# ---- AC12 ------------------------------------------------------------------
def test_s405_ac12_open_session_bar_dropped():
    now = _utc(2027, 1, 12, 17, 30)  # 18:30 Oslo; US open
    mon = Bar(Decimal(10), "USD", date(2027, 1, 11), _utc(2027, 1, 11, 21, 0))
    tue = Bar(Decimal(11), "USD", date(2027, 1, 12), _utc(2027, 1, 12, 21, 0))
    assert last_closed_bar([mon, tue], now) == mon
    assert last_closed_bar([tue, mon], now) == mon
    assert last_closed_bar([tue], now) is None
    nok = Bar(Decimal(5), "NOK", date(2027, 1, 12), _utc(2027, 1, 12, 15, 25))
    assert last_closed_bar([mon, nok], now) == nok
    assert last_closed_bar([], now) is None
    unknown_end = Bar(Decimal(5), "NOK", date(2027, 1, 12), None)
    assert last_closed_bar([unknown_end], now) is None


# ---- AC15 ------------------------------------------------------------------
def test_s405_ac15_plausible_rate():
    assert clean_rate(10.9, "USD", "NOK") == Decimal("10.9")
    assert str(clean_rate(10.9, "USD", "NOK")) == "10.9"
    for bad in (math.nan, math.inf, -math.inf, 0, -1, 0.9, None, True, "x"):
        assert clean_rate(bad, "USD", "NOK") is None
    assert clean_rate(1, "USD", "NOK") == Decimal(1)  # at least 1 passes


def test_s405_ac15_jpy_size_rate_kept():
    assert clean_rate(0.0712345678, "JPY", "NOK") == Decimal("0.0712345678")
    assert clean_rate(0.07123456789123, "JPY", "NOK") == Decimal("0.0712345679")
    assert clean_rate(1e-12, "JPY", "NOK") is None  # rounds to zero


def test_s405_ac15_price_checks():
    assert clean_price(12.34) == Decimal("12.34")
    assert clean_price(0.1 + 0.2) == Decimal("0.3")
    for bad in (math.nan, math.inf, 0, -0.5, None):
        assert clean_price(bad) is None


def test_s405_ac15_huge_number_is_refused():
    for huge in (1e18, 1e22, Decimal("1e40"), 10**30):
        assert clean_price(huge) is None
        assert clean_rate(huge, "JPY", "NOK") is None


# ---- AC13 rate half --------------------------------------------------------
_PAIR = ("USD", "NOK")


def _r(d, rate="10.9", pair=_PAIR):
    return FxRate(d, pair[0], pair[1], Decimal(rate))


def test_s405_ac13_rate_age_five_ok_six_not():
    today = date(2027, 1, 20)
    assert pick_rate([_r(today - timedelta(days=5))], _PAIR, today) == Decimal("10.9")
    assert pick_rate([_r(today - timedelta(days=6))], _PAIR, today) is None
    assert pick_rate([], _PAIR, today) is None


def test_s405_ac13_newest_on_or_before_today_later_ignored():
    today = date(2027, 1, 20)
    rates = [
        _r(date(2027, 1, 18), "10.1"),
        _r(date(2027, 1, 19), "10.2"),
        _r(date(2027, 1, 21), "99"),
        _r(today, "10.3"),
        _r(today, "10.3", ("EUR", "NOK")),
    ]
    assert pick_rate(rates, _PAIR, today) == Decimal("10.3")
    assert pick_rate([_r(date(2027, 1, 21), "99")], _PAIR, today) is None
    assert pick_rate(rates, ("GBP", "NOK"), today) is None


def test_s405_ac13_monday_close_tuesday_rate():
    assert pick_rate([_r(date(2027, 1, 12))], _PAIR, date(2027, 1, 12)) == Decimal(
        "10.9"
    )
