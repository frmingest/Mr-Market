"""Every sentence that says why a company has no worth range, in one place (S503 plan, "Logic and files").

Counts and dates only: no name, no amount. Words are never frozen (constitution rule 3).
"""

from __future__ import annotations

from datetime import date

FUND = "a fund: no yearly figures of its own"
NOT_ASKED = "no yearly report is looked up for this listing"
NO_REPORT = "no yearly report read yet"
CLASS_UNKNOWN = "the newest report does not show if it is a bank or insurer"
TWO_CURRENCIES = "its reports are in two currencies"
NEWEST_NOT_FULL = "the newest year has no full figures"
NEWEST_A_LOSS = "the newest year made no profit for its owners"
MIDDLE_A_LOSS = "the middle of its years is no profit for its owners"
NO_SHARES = "no share count"
EQUITY_UNKNOWN = "its equity per share is not known"
NO_EQUITY = "its equity is zero or below"
RETURN_TOO_LOW = "its return on equity is too low to judge"
PART_UNKNOWN = "its holders' part of the profit is not known"
PART_TOO_SMALL = "its holders own under 5% of the profit"

TOO_FAR = "worth guess is too far from the price to trust"


def too_old(year_end: date) -> str:
    return f"last yearly report is for {year_end.isoformat()}, too old"


def too_few(usable: int, window: int) -> str:
    return f"only {usable} of {window} years have full figures"
