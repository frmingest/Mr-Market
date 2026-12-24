"""S405-T3: what the `prices-daily` job does when something is missing or wrong.

Criteria: S405-AC4, AC5, AC14, AC15 (job half).
"""

from __future__ import annotations

import logging
from datetime import date

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.facts.market.close_batch import Failed, Refused
from app.jobs import prices_daily
from app.models.prices import FxRate, JobRun
from app.models.world_facts import Company, PricePoint
from tests.integration.price_job_helpers import (
    DEMO2,
    DEMO3,
    NOMARKET,
    PIP,
    RETRY,
    SAMPLE,
    THIRD,
    Source,
    close,
    count,
    down,
    factory,
    good,
    hold,
    no_outside_call,
    prices,
    run,
    runs,
    tower,
    utc,
)

__all__ = ["factory", "no_outside_call"]  # fixtures used by name


# S405-AC4 ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "source",
    [
        down(),
        Source(error=ConnectionError("PIP.OL 12.5")),
        Source(
            {
                "PIP.OL": close("12.5", "NOK"),
                "DEMO-3": Failed("YFRateLimitError", rate_limited=True),
                "USDNOK=X": close("10.9", "NOK"),
            }
        ),
        Source(),  # every answer empty: nothing priced
    ],
    ids=["all failed", "call raised", "rate limited", "nothing priced"],
)
def test_s405_ac4_outage_stores_nothing_and_fails(
    factory: sessionmaker[Session], source: Source
) -> None:
    hold(factory, PIP, DEMO3)
    assert run(factory, source) == 1
    assert (count(factory, PricePoint), count(factory, FxRate)) == (0, 0)
    assert [(s, o) for s, o, _ in runs(factory)] == [("1", "outage")]
    errors = [k for k in runs(factory)[0][2] if k.startswith("errors.")]
    assert errors, "an outage is counted under an error type"


def test_s405_ac4_outage_copies_nothing_forward(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP, DEMO3)
    run(factory, good())
    assert run(factory, down(), utc(13)) == 1
    assert count(factory, PricePoint) == 2
    assert prices(factory)["PIP"][0] == date(2027, 1, 12)


def test_s405_ac4_another_error_fails_the_run_but_keeps_what_priced(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP, DEMO2)
    source = Source({"PIP.OL": close("12.5", "NOK"), "DEMO-2.OL": Failed("KeyError")})
    assert run(factory, source) == 1
    assert list(prices(factory)) == ["PIP"]
    assert [(s, o) for s, o, _ in runs(factory)] == [("1", "failed")]


def test_s405_ac4_a_failing_store_stores_nothing_and_exits_non_zero(
    factory: sessionmaker[Session], monkeypatch: pytest.MonkeyPatch
) -> None:
    hold(factory, PIP, DEMO3)

    def broken(*_a: object, **_k: object) -> None:
        raise RuntimeError("part way")

    monkeypatch.setattr(prices_daily, "store_rate", broken)
    assert run(factory, good()) == 1
    assert (count(factory, PricePoint), count(factory, FxRate)) == (0, 0)
    assert [(s, o) for s, o, _ in runs(factory)] == [("1", "failed")]


def test_s405_ac4_no_database_exits_non_zero() -> None:
    source = good()
    assert run(None, source) == 1
    assert source.calls == []


def test_s405_ac4_log_names_nothing(
    factory: sessionmaker[Session],
    caplog: pytest.LogCaptureFixture,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    hold(factory, PIP, DEMO3, NOMARKET)
    with caplog.at_level(logging.DEBUG):
        run(factory, down())
        run(factory, down(), RETRY)
        run(factory, good(), utc(13))
        run(factory, good(), utc(13))  # already ran
        run(factory, Source(error=ValueError("Pip's Lemonade 7319 at 12.5")), utc(14))
        run(factory, good(), utc(16))  # weekend
        run(factory, good(), utc(15), SAMPLE)

        def broken(*_a: object, **_k: object) -> None:
            raise RuntimeError("PIP.OL 12.5 10.9")

        monkeypatch.setattr(prices_daily, "store_prices", broken)
        run(factory, good(), utc(18))
    lines = [r.getMessage() for r in caplog.records if r.name.startswith("app.")]
    everything = "\n".join(r.getMessage() for r in caplog.records)
    assert not [r for r in caplog.records if r.name == "yfinance"]
    with factory() as s:
        ids = [str(i) for i in s.scalars(select(Company.id))]
    secrets = ["Pip", "Lemonade", "PIP", "DEMO", "Made Up", "USDNOK", "7319"]
    for word in secrets + ids + ["12.5", "20.25", "10.9"]:
        assert word not in everything, word
    assert "errors.ConnectionError=3" in lines[0]
    assert "outage" in lines[0]
    assert any("errors.ValueError=1" in line for line in lines)
    assert any("failed, RuntimeError" in line for line in lines)


def test_s405_ac4_job_row_counts_are_numbers_only(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP, DEMO3, NOMARKET)
    run(factory, good())
    counts = runs(factory)[0][2]
    assert all(type(v) is int for v in counts.values()), counts
    assert counts == {
        "companies": 3,
        "followed": 0,
        "no_symbol": 1,
        "priced": 2,
        "unknown": 0,
        "refused": 0,
        "failed": 0,
        "stored": 2,
        "already_stored": 0,
        "currency_mismatch": 0,
        "rates_stored": 1,
        "rates_refused": 0,
        "rates_missing": 0,
        "lookup_found": 0,  # S406: DEMO-4 has no ISIN, so nothing is searched
        "lookup_none": 0,
        "lookup_many": 0,
        "lookup_invalid_isin": 1,
        "lookup_unknown_market": 0,
        "lookup_refused_shape": 0,
    }
    with factory() as s:
        row = s.scalars(select(JobRun)).one()
        assert (row.job, row.day, row.finished_at is not None) == (
            "prices-daily",
            date(2027, 1, 12),
            True,
        )


def test_s405_ac4_six_day_price_asleep(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP)
    run(factory, good())  # dated 2027-01-12
    for now in (utc(13), utc(14), utc(15), utc(18)):
        assert run(factory, down(), now) == 1
    five = tower(factory, "Pip's Lemonade", date(2027, 1, 17))
    six = tower(factory, "Pip's Lemonade", date(2027, 1, 18))
    assert five.mood.value != "asleep"
    assert (six.mood.value, six.mood.reason) == ("asleep", "Price is 6 days old")


def test_s405_ac4_holiday_gap_over_five_days_asleep(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP)
    source = Source({"PIP.OL": close("12.5", "NOK", 6)})  # the last close: a long break
    assert run(factory, source, utc(11)) == 0
    assert run(factory, source) == 0
    assert prices(factory)["PIP"][0] == date(2027, 1, 6)
    assert count(factory, PricePoint) == 1
    mood = tower(factory, "Pip's Lemonade", date(2027, 1, 12)).mood
    assert (mood.value, mood.reason) == ("asleep", "Price is 6 days old")


# S405-AC5 ---------------------------------------------------------------------------------


def test_s405_ac5_unknown_ticker_not_outage(
    factory: sessionmaker[Session], caplog: pytest.LogCaptureFixture
) -> None:
    hold(factory, PIP, DEMO2)
    source = Source({"PIP.OL": close("12.5", "NOK")})
    with caplog.at_level(logging.INFO):
        assert run(factory, source) == 0
        assert run(factory, source, RETRY) == 0  # not retried
    assert len(source.calls) == 1
    assert list(prices(factory)) == ["PIP"]
    assert runs(factory)[0][2]["unknown"] == 1
    assert "unknown=1" in caplog.records[0].getMessage()
    t = tower(factory, "Made Up Two", date(2027, 1, 12))
    assert (t.mood.value, t.mood.reason) == ("asleep", "No price yet")
    assert t.size.value == "unknown"


def test_s405_ac5_null_symbol_never_sent(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP, NOMARKET)
    source = good()
    assert run(factory, source) == 0
    assert source.calls == [["PIP.OL"]]
    assert runs(factory)[0][2]["no_symbol"] == 1


# S405-AC14 --------------------------------------------------------------------------------


def test_s405_ac14_retry_once_after_an_outage(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP, DEMO3)
    assert run(factory, down()) == 1
    second = good()
    assert run(factory, second, RETRY) == 0
    assert len(second.calls) == 1 and count(factory, PricePoint) == 2
    assert [(s, o) for s, o, _ in runs(factory)] == [("1", "outage"), ("2", "ok")]


def test_s405_ac14_no_third_run(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP, DEMO3)
    run(factory, down())
    assert run(factory, down(), RETRY) == 1
    third = good()
    assert run(factory, third, RETRY) == 0
    assert run(factory, third, THIRD) == 0
    assert third.calls == [] and len(runs(factory)) == 2


def test_s405_ac14_after_a_good_run_none(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP)
    run(factory, good())
    second = good()
    assert run(factory, second, RETRY) == 0
    assert second.calls == [] and len(runs(factory)) == 1


def test_s405_ac14_yesterdays_outage_gives_no_retry_today(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP)
    run(factory, down())
    second = good()
    assert run(factory, second, utc(13, 18)) == 0
    assert second.calls == []


# S405-AC15 (job half) ----------------------------------------------------------------------


@pytest.mark.parametrize("answer", [Refused(), close("0.9", "NOK")], ids=["nan", "low"])
def test_s405_ac15_a_refused_rate_is_missing_and_counted(
    factory: sessionmaker[Session], answer: object
) -> None:
    hold(factory, PIP, DEMO3)
    source = good()
    source.answers["USDNOK=X"] = answer
    assert run(factory, source) == 0
    assert count(factory, FxRate) == 0 and count(factory, PricePoint) == 2
    assert runs(factory)[0][2]["rates_refused"] == 1
