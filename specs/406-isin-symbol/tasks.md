# S406 tasks: Price symbol from the ISIN in my broker file

Spec: `specs/406-isin-symbol/specification.md`, rev 1. Plan: `specs/406-isin-symbol/plan.md`.

## Tasks

T1 and T2 can merge in either order, before the weekday job (S405-T3). T2, the first PR with the search call, carries the register and data-map rows. Every test name starts with its criterion ID.

- [x] S406-T1 The pure parts in `isin_symbol.py`: ISIN check digit, clean symbol shape, pick exactly one listing on the market (Oslo ".OL"; US by exchange code), outcome counts; `market()` in `yahoo_symbol.py`, with `price_symbol` calling it. Unit tests first in `test_s406_isin_symbol.py` (S406-AC1 pick half, S406-AC2 pick half, S406-AC3 check-digit half, S406-AC6) · after: none · 3 h
- [x] S406-T2 The search call `search_listings` in `yfinance_search.py` (zero news; only symbol and exchange copied; a faulty answer is `Failed`; never raises); the shared rate-limit rule beside `Failed`; the `yfinance` logger muted in `yfinance_search.py` itself; the D-045 register row (now "sees no holdings", only `latest_closes`) and the data-map price-request row are rewritten to name the ISIN search. Unit tests first in `test_s406_search.py` on a fake `yf.Search` with hostile news (S406-AC7 unit half, S406-AC8 unit half, S406-AC9 log half, S406-AC11) · after: S405-T2 (#314) · 3 h
- [ ] S406-T3 A re-upload keeps a found symbol: `positions.py` keeps it when the market is the same and clears it when the market changes; the ticker rule is unchanged. Integration and API tests first in `test_s406_reupload.py` (S406-AC10 store and route half) · after: T1, S404-T5 (#311) · 2 h
- [ ] S406-T4 The lookup step `symbol_lookup.py` inside the weekday job: 18:30 slot only, before symbols are listed; held, unknown, valid, known market; one search each; own commit; failures counted, not an outage; rate limit skips the rest; counts in the log line and `job_runs`. Integration tests first in `test_s406_symbol_lookup.py` on a fake search (S406-AC1, S406-AC2, S406-AC3, S406-AC4, S406-AC5, S406-AC7, S406-AC8, S406-AC9, S406-AC10 job half) · after: T2, T3, S405-T3 (#315) · 4 h
- [ ] S406-T5 [manual] Look and judge: after Faiz's first real upload and the next weekday run, his Oslo towers show a price and trading date, or Asleep "No price yet"; one `evidence.md` line with counts, no names (S406-AC12) · after: T4, S405-T5 (#317), S404-T6 (#312) · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S406-AC1 | T1, T4 | unit, integration |
| S406-AC2 | T1, T4 | unit, integration |
| S406-AC3 | T1, T4 | unit, integration |
| S406-AC4 | T4 | integration |
| S406-AC5 | T4 | integration |
| S406-AC6 | T1 | unit |
| S406-AC7 | T2, T4 | unit, integration |
| S406-AC8 | T2, T4 | unit, integration |
| S406-AC9 | T2, T4 | unit, integration |
| S406-AC10 | T3, T4 | integration, API |
| S406-AC11 | T2 | look, unit |
| S406-AC12 | T5 | manual |

## Found while building

- none yet
