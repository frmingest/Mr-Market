"""S405-AC14 (unit half): when a start may run. Pure: slot number and stored outcomes in, yes or no out."""

from __future__ import annotations

from app.facts.market.yahoo_symbol import fx_symbol
from app.jobs.runs import FAILED, OK, OUTAGE, may_run


def test_s405_ac14_one_retry_after_outage_only() -> None:
    assert may_run(1, {}) is True
    assert may_run(2, {1: OUTAGE}) is True
    assert may_run(2, {1: OK}) is False
    assert may_run(2, {1: FAILED}) is False  # it failed, but not with an outage
    assert may_run(2, {}) is False  # no 18:30 run on record: nothing to retry


def test_s405_ac14_no_third_run() -> None:
    assert may_run(1, {1: OUTAGE}) is False  # the same slot never runs twice
    assert may_run(2, {1: OUTAGE, 2: OUTAGE}) is False
    assert may_run(2, {1: OUTAGE, 2: OK}) is False


def test_s405_ac18_fx_symbol_has_one_home() -> None:
    assert fx_symbol("usd", "NOK") == "USDNOK=X"
