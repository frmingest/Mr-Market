"""Yearly reports, version 1: how many are read, how old one may be, how big a file may be.

S407 plan, decisions 8, 10 and 11. Frozen with `world_rules/wall_lines_v1.py`: a change is
`filings_v2.py`, never an edit here (constitution rule 3).
"""

from __future__ import annotations

# The newest reports read for a company. Each gives two years, so four reach back five.
REPORTS_READ = 4

# A report is too old for a wall once more than this many calendar months have passed since its year end.
MAX_AGE_MONTHS = 18

# A download, and the report unpacked from it, are each stopped here.
MAX_FILE_BYTES = 150 * 1024 * 1024

# Interest cover keeps this many decimals, rounded down: rounding never lifts a wall onto an edge.
COVER_DECIMALS = 10
