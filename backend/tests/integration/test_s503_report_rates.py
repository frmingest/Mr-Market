"""S503-T5: the weekday price job also asks for the rates of the currencies worth ranges are in.

Criterion: S503-AC11. A fake source, made-up names and amounts only (D-009).
"""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.engine.tables.worth_reasons_v1 import NEWEST_A_LOSS
from app.models.followed import Followed
from app.models.prices import FxRate
from app.models.world_facts import Company, PricePoint, WorthRange
from app.records.imports.positions import HeldRow
from tests.integration.price_job_helpers import (
    DEMO2,
    DEMO3,
    FIRST,
    NOMARKET,
    PIP,
    RETRY,
    Source,
    close,
    count,
    down,
    factory,
    good,
    hold,
    no_outside_call,
    run,
    runs,
    tower,
)

__all__ = ["factory", "no_outside_call"]  # fixtures used by name


def worth(
    factory: sessionmaker[Session],
    row: HeldRow,
    currency: str | None,
    on: date = date(2027, 1, 9),
) -> None:
    """A stored range of 0.80, 1.00 and 1.40, or a reason row when `currency` is None."""
    amounts = [Decimal("0.8"), Decimal(1), Decimal("1.4")] if currency else [None] * 3
    with factory.begin() as s:
        s.add(
            WorthRange(
                company_id=s.scalars(
                    select(Company.id).where(Company.ticker == row.ticker)
                ).one(),
                as_of=on,
                low=amounts[0],
                middle=amounts[1],
                high=amounts[2],
                currency=currency,
                reason=None if currency else NEWEST_A_LOSS,
                source="made up",
                rule_version="worth_v1",
            )
        )


def test_s503_ac11_report_currency_rate(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP, DEMO2)
    worth(factory, PIP, "USD")
    worth(factory, DEMO2, "USD")
    source = good()
    source.answers["DEMO-2.OL"] = close("7", "NOK")
    assert run(factory, source) == 0
    assert source.calls == [["DEMO-2.OL", "PIP.OL", "USDNOK=X"]], "one rate for the two"
    with factory() as s:
        fx = s.scalars(select(FxRate)).one()
        assert (fx.as_of, fx.base, fx.quote, fx.rate) == (
            date(2027, 1, 11),
            "USD",
            "NOK",
            Decimal("10.9"),
        )
    assert runs(factory)[0][2]["rates_stored"] == 1
    # and the world then judges 12.50 NOK against 1.00 USD, 10.90 NOK
    mood = tower(factory, "Pip's Lemonade", date(2027, 1, 12)).mood
    assert (mood.value, mood.as_of) == ("cheery", date(2027, 1, 9))


def test_s503_ac11_the_owner_currency_needs_no_rate(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP)
    worth(factory, PIP, "NOK")
    source = good()
    assert run(factory, source) == 0
    assert source.calls == [["PIP.OL"]]


def test_s503_ac11_only_the_newest_row_counts(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP, DEMO2)
    worth(factory, PIP, "USD", date(2027, 1, 2))
    worth(factory, PIP, None)  # a reason since: no range is left to compare
    worth(factory, DEMO2, "USD", date(2027, 1, 2))
    worth(factory, DEMO2, "EUR")
    source = good()
    run(factory, source)
    assert source.calls == [["DEMO-2.OL", "PIP.OL", "EURNOK=X"]]


def test_s503_ac11_a_company_no_longer_held_is_not_asked_for(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, DEMO3)
    worth(factory, DEMO3, "EUR")
    hold(factory, PIP)
    source = good()
    assert run(factory, source) == 0
    assert source.calls == [["PIP.OL"]]


def test_s503_ac11_a_company_sold_but_followed_asks_for_no_rate(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, DEMO2)
    worth(factory, DEMO2, "USD")
    hold(factory, PIP)
    with factory.begin() as s:
        sold = s.scalars(select(Company.id).where(Company.ticker == DEMO2.ticker)).one()
        s.add(Followed(company_id=sold, followed_at=FIRST))
    source = good()
    source.answers["DEMO-2.OL"] = close("7", "NOK")
    assert run(factory, source) == 0
    assert source.calls == [["DEMO-2.OL", "PIP.OL"]]


def test_s503_ac11_a_missing_rate_does_not_stop_the_prices(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, PIP, NOMARKET)
    worth(factory, PIP, "USD")
    worth(factory, NOMARKET, "EUR")
    source = Source({"PIP.OL": close("12.5", "NOK")})
    assert run(factory, source) == 0
    assert source.calls == [["PIP.OL", "EURNOK=X", "USDNOK=X"]]
    counts = runs(factory)[0][2]
    assert (counts["stored"], counts["rates_missing"]) == (1, 2)
    assert count(factory, FxRate) == 0


def test_s503_ac11_an_outage_stores_no_rate(factory: sessionmaker[Session]) -> None:
    hold(factory, PIP)
    worth(factory, PIP, "USD")
    assert run(factory, down()) == 1
    assert count(factory, FxRate) == 0


def test_s503_ac11_a_rate_alone_does_not_hide_a_price_outage(
    factory: sessionmaker[Session],
) -> None:
    """S405-AC4 and AC14 still hold: no share was priced, so 19:30 tries again."""
    hold(factory, PIP)
    worth(factory, PIP, "USD")
    only_rate = Source({"USDNOK=X": close("10.9", "NOK", 11)})
    assert run(factory, only_rate) == 1
    assert [(s, o) for s, o, _ in runs(factory)] == [("1", "outage")]
    assert count(factory, FxRate) == 0
    assert run(factory, good(), RETRY) == 0
    assert (count(factory, PricePoint), count(factory, FxRate)) == (1, 1)


def test_s503_ac11_a_rate_asked_for_by_itself_is_no_outage(
    factory: sessionmaker[Session],
) -> None:
    hold(factory, NOMARKET)  # no symbol, so no price to ask for
    worth(factory, NOMARKET, "USD")
    assert run(factory, good()) == 0
    assert count(factory, FxRate) == 1
