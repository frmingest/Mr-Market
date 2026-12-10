"""Mood rule v1: the edges, limits and currencies behind Mr Market's mood.

Provenance (constitution rules 3 and 9): `specs/501-price-zone-and-mood/plan.md`,
decisions 1 and 2. Band sides and age limits are the spec's mood rule. The idea
of a price zone comes from Aladdin's `_zone`
(`reuse-parts/backend/app/engine/valuation/board.py`); it is rewritten, not copied.

Currency list basis: ISO 4217 list one (active codes), typed in by hand on
2026-12-10 and cross-checked that day against Debian iso-codes as shipped in
pycountry 26.2.16: same codes, apart from COIN and the left-out ones below. The
SIX-published amendment itself could not be fetched from here. Post-2024 changes
applied: BGN removed (Bulgaria adopted the euro on 2026-01-01), HRK removed,
XCG replaces ANG, ZWG replaces ZWL, SLE and VED present. Left out because nobody
quotes a price in them: XXX, XTS, the metals XAU XAG XPT XPD, XDR, XBA to XBD,
XSU, XUA, XAD (an accounting unit) and the fund codes BOV CLF COU MXV UYI UYW CHE CHW USN. COIN is the
practice currency. CNH is not ISO 4217, so it is not accepted.

Frozen as one rule version with `world_rules/mood_v1.py`. A change is
`mood_v2.py`, never an edit here (constitution rule 3).
"""

from __future__ import annotations

MOOD_RULES_VERSION = "mood_v1"

# The six values, in the order the spec lists them.
MOOD_VALUES: tuple[str, ...] = ("gloomy", "glum", "cheery", "giddy", "masked", "asleep")

# Price zone, row 9. Walk the edges in order; the first that holds decides:
# (edge, price may equal the edge, mood). Below low: gloomy; below middle: glum;
# up to and including high: cheery. Otherwise (above high): giddy.
BAND_SIDES: tuple[tuple[str, bool, str], ...] = (
    ("low", False, "gloomy"),
    ("middle", False, "glum"),
    ("high", True, "cheery"),
)
ABOVE_HIGH_MOOD = "giddy"

# Ages are whole calendar days; a limit of N allows N.
RANGE_AGE_LIMIT_DAYS = 180
PRICE_AGE_LIMIT_DAYS = 5

# An amount is usable only if abs(Decimal.adjusted()) is at most this.
MAX_ADJUSTED_EXPONENT = 30

ACCEPTED_CURRENCIES: frozenset[str] = frozenset(
    """
    AED AFN ALL AMD AOA ARS AUD AWG AZN BAM BBD BDT BHD BIF BMD BND BOB BRL BSD
    BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP
    ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS
    INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR
    LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN
    NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD
    SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY
    TTD TWD TZS UAH UGX USD UYU UZS VED VES VND VUV WST XAF XCD XCG XOF XPF YER
    ZAR ZMW ZWG
    COIN
    """.split()  # noqa: SIM905 - one readable block of codes
)
