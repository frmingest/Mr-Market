"""Worth rule v1: every number behind a company's low, middle and high worth.

Provenance (constitution rules 3 and 9): `specs/503-worth-ranges/specification.md`, "Worth rule (v1)", and
its plan, decision 1. The shape follows Aladdin's fourth valuation assumptions, whose file is not in this
repo; its window, fewest years and uneven limit can be read in
`reuse-parts/backend/tests/unit/test_valuation_guardrails.py`. The hurdle rate is fixed (D-020), where
Aladdin's moved with the market.

Every rate is a fraction: 0.10 is 10%. Built from strings, never from a float. One rule version with
`world_rules/worth_v1.py`. Once frozen, a change is `worth_v2.py`, never an edit here.
"""

from __future__ import annotations

from decimal import Decimal

WORTH_RULES_VERSION = "worth_v1"

# What a year's wait costs, for every company and currency (D-020; accepted with the spec).
HURDLE_RATE = Decimal("0.10")

# Growth: from the company's own rate, in even steps, to the long-run rate in the last year ahead.
LONG_RUN_GROWTH = Decimal("0.025")
GROWTH_CAP = Decimal("0.10")
GROWTH_STEP = Decimal("0.03")  # low and high: this much under and over
YEARS_AHEAD = 10

# Which filed years count.
WINDOW_YEARS = 5
MIN_YEARS = 3
UNEVEN_TIMES = Decimal(2)  # above twice the median, or below half of it

# Banks and insurers: return on equity.
BANK_RETURN_CAP = Decimal("0.20")
BANK_RETURN_STEP = Decimal("0.02")

# A middle worth more than this many times the price, or the price more than this many times it, is held
# back as not believable. Judged when the world is read (S503-T4), never when a range is made.
BELIEF_LIMIT_TIMES = Decimal(3)

SIGNIFICANT_DIGITS = 3

# A share count worked out from earnings per share: rounding of that figure may move it by this much at most.
SHARE_COUNT_SLACK = Decimal("0.01")

# A savings bank's certificate holders own a part of it. Under the first: no range. Above the second: the
# whole bank, as the gap is more likely new or bought-back shares.
HOLDERS_PART_MIN = Decimal("0.05")
HOLDERS_PART_MAX = Decimal("0.85")

# A year that ends in the first days of January belongs to the year before (52-week years).
FISCAL_YEAR_SLACK_DAYS = 15
