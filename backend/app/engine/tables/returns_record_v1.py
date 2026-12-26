"""Returns record rule v1: its numbers and its closed lists (S112-T1, plan decisions 1, 5 and 6).

Provenance (constitution rules 3 and 9): `specs/112-raven-and-returns-ring/plan.md`; the tiers are the economy
standard's returns-record proxy (`.claude/standards/economy-and-truth.md`, D-003). The hurdle is not here: it
is `worth_v1.HURDLE_RATE`, the one hurdle (D-020). One rule version with `world_rules/returns_record_v1.py`.
Once frozen, a change is `returns_record_v2.py`, never an edit here.
"""

from __future__ import annotations

from typing import Final

RULES_VERSION: Final = "returns_record_v1"

WINDOW_YEARS = 5  # the latest five fiscal years, all of them
STRONG_FROM = 5  # good years
MIXED_FROM = 3  # under this: thin

# A year that ends in the first days of January belongs to the year before, as worth_v1 names years.
FISCAL_YEAR_SLACK_DAYS = 15

NEW_FOR_DAYS = 30  # a raven stays this long after its report's publishing day

STRONG, MIXED, THIN = "strong", "mixed", "thin"
UNKNOWN, NOT_APPLICABLE = "unknown", "not_applicable"

FUND = "fund"
NO_REPORT = "no_report"
TOO_OLD = "too_old"
NEWEST_UNCLEAR = "newest_unclear"
CLASS_UNKNOWN = "class_unknown"
BANK = "bank"
TOO_FEW_YEARS = "too_few_years"
YEAR_MISSING_OR_TWICE = "year_missing_or_twice"
TWO_CURRENCIES = "two_currencies"
FIGURE_MISSING = "figure_missing"
NO_MONEY = "no_money"
TAX_UNCLEAR = "tax_unclear"

# In the order they are checked: the first that fits is said.
REASONS = (
    FUND,
    NO_REPORT,
    TOO_OLD,
    NEWEST_UNCLEAR,
    CLASS_UNKNOWN,
    BANK,
    TOO_FEW_YEARS,
    YEAR_MISSING_OR_TWICE,
    TWO_CURRENCIES,
    FIGURE_MISSING,
    NO_MONEY,
    TAX_UNCLEAR,
)
# These two are not "not known": there is no such record for them.
NEVER_APPLIES = frozenset({FUND, BANK})
