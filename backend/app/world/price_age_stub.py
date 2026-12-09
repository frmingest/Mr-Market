"""The price-age limit until S501 sets its own (S401 plan, decision 8).

A price older than this many days counts as unpriced (S501-AC4). S401-T8 replaces this
file's number with S501's limit; nothing else in the build hard-codes it.
"""

from __future__ import annotations

PRICE_AGE_LIMIT_DAYS = 5
