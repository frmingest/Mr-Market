"""S503-T3: splits from Yahoo, on a fake `yfinance` ticker. A failure never looks like "no split"."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

import pandas as pd
import pytest

from app.providers.base import MarketDataUnavailableError
from app.providers.yfinance_provider import YFinanceMarketDataProvider


def provider(answer: object, monkeypatch: pytest.MonkeyPatch):
    class Ticker:
        def history(self, **asked: object) -> object:
            assert asked["period"] == "max" and asked["actions"] is True
            if isinstance(answer, Exception):
                raise answer
            return answer

    source = YFinanceMarketDataProvider()
    monkeypatch.setattr(source, "_ticker", lambda _symbol: Ticker())
    return source


def history(*ratios: float) -> pd.DataFrame:
    days = pd.date_range("2026-03-02", periods=len(ratios), tz="Europe/Oslo")
    return pd.DataFrame({"Close": 1.0, "Stock Splits": ratios}, index=days)


def test_s503_ac12_splits_keep_their_day_and_ratio(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    found = provider(history(0, 2, 0, 0.1), monkeypatch).get_split_history("PIP.OL")
    assert [(e.ex_date.date(), e.ratio) for e in found] == [
        (date(2026, 3, 3), Decimal(2)),
        (date(2026, 3, 5), Decimal("0.1")),
    ]
    assert provider(history(0, 0), monkeypatch).get_split_history("PIP.OL") == []


@pytest.mark.parametrize(
    "answer",
    [None, history(), history(0).drop(columns="Stock Splits"), OSError("down")],
    ids=["nothing", "empty", "no split column", "an error"],
)
def test_s503_ac9_a_failed_answer_is_not_no_split(
    answer: object, monkeypatch: pytest.MonkeyPatch
) -> None:
    with pytest.raises(MarketDataUnavailableError):
        provider(answer, monkeypatch).get_split_history("PIP.OL")
