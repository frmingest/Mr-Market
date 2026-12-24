# S406 plan: Price symbol from the ISIN in my broker file

| | |
|---|---|
| Spec | `specs/406-isin-symbol/specification.md`, rev 1 |
| Spec issue | #339 |

## In plain words

The weekday price job gets one new first step. For each company you hold that has no price symbol, it asks Yahoo's search about the ISIN. It keeps the one listing that sits on the company's own market. With no such listing, or two, nothing is kept and the tower stays Asleep. A symbol is found once and then reused.

Two choices for you. A failed search never counts as an outage: other prices still arrive. A new upload keeps a found symbol unless the company's market changed.

Biggest risk: Yahoo's search may know few Oslo ISINs, so some towers stay Asleep. Your first real run shows how many. Undo: revert the job step; found symbols can be cleared in one statement.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Read the ISIN from `companies.isin` (migration 0004; S404-T4's store fills it). No migration | Read `companies.ticker`, where T4 puts the ISIN as a label when the file has no ticker | The column exists and the store matches by it (S404 decision 8). `ticker` is a real ticker in other layouts | 2, 8 |
| 2 | No "symbol source" column. Only a NULL `price_symbol` is searched, so a ticker-rule symbol is never replaced (AC4) | `price_symbol_source` plus migration 0006 | Nothing reads it. A search-found symbol is already marked: `ticker` equals `isin` | 8 |
| 3 | Pure `backend/app/facts/market/isin_symbol.py`: `isin_valid` (ISO 6166 check digit, `[A-Z]{2}[A-Z0-9]{9}[0-9]`), `clean_symbol` (text only, `isascii()` before upper-casing, then `fullmatch` `[A-Z0-9.-]{1,20}`, else `None`), `pick_symbol(listings, market)` giving `Found`, `NoMatch` or `Many`, and `LookupCounts`. `yahoo_symbol.py` gains pure `market(exchange)` (Oslo, US or `None`); `price_symbol` calls it | Checks inside the job | One market rule for both specs (ET-2); exact tests | 1, 2, 8 |
| 4 | Match: Oslo, the clean symbol ends ".OL" with at least one character before it. US, no dot and exchange code exactly one of `NYQ`, `NMS`, `NGM`, `NCM`, `ASE`, `PCX` (NYSE, Nasdaq's three tiers, NYSE American, NYSE Arca). Over-the-counter (`PNK`, `OQB`, `OQX`), Cboe and all others never match. Distinct clean symbols are counted, so one listing returned twice is one | Read `exchDisp`, names or the first result | AC1, AC2, log 4. Codes are compared as exact text only | 2, 5 |
| 5 | Search call in new `backend/app/providers/yfinance_search.py`, `search_listings(isin) -> list[Listing] \| Failed`. It calls `yf.Search(isin, max_results=10, news_count=0, lists_count=0, recommended=0, include_cb=False, enable_fuzzy_query=False)` and copies only each quote's `symbol` and `exchange` into `Listing(symbol: object, exchange: object)`. The answer object is then dropped. An answer whose `search.response` has no `quotes` key is `Failed("FaultyAnswer")` (`search.quotes` is `[]` both for `{}` and for no match): yfinance 1.7.0 swallows bad JSON into `{}`. It never raises | A method on `YFinanceMarketDataProvider` | That file is 419 lines on #338. A small file keeps T2 apart from it. Zero news means news never enters memory; it is ignored anyway (AC7) | 5, 8 |
| 6 | `yfinance_search.py` itself sets the `yfinance` logger to CRITICAL at import; the test imports it without calling any helper. yfinance logs the query (an ISIN) at ERROR on a bad answer | Only `log_hygiene.py`, which only tests call | Muted wherever the search runs; S405's symbols get the same cover | 9 |
| 7 | New `backend/app/jobs/symbol_lookup.py`, `look_up_symbols(session, search) -> LookupCounts`. `prices_daily` calls it in the 18:30 slot only, after the sample-mode and slot checks and before it lists symbols. Order per company: held in the newest snapshot, NULL symbol, valid ISIN, known market, one search. It commits found symbols in its own transaction, so a later price outage keeps them | Search at upload; a separate job | The upload never calls out (S405-AC17). Same run gets PIP's close (AC1); the 19:30 retry never searches (AC5) | 2, 9 |
| 8 | A `Failed` search is counted by error type and never an outage (AC8). After a rate-limited answer the run's remaining searches are skipped and counted under that type. No extra retry | Keep searching | A limiter answers the next call the same way | 2 |
| 9 | Counts: found, none, many, invalid ISIN (a missing ISIN counts here), unknown market, refused shape (result symbols dropped), one per error type. One log line, and `job_runs.counts` under `lookup_` keys. Numbers only | Per-company lines | AC9, S404-AC9 | 9 |
| 10 | Re-upload, `positions.py` `_company`: with a ticker, the ticker rule as before. The ticker rule runs on the real ticker only, never on an ISIN label in `ticker` (S404-T4 does this; T3's test `test_s406_ac10_isin_label_gives_null_symbol` holds it). Without one, keep the symbol when `market(old exchange) == market(new exchange)`, else NULL (searched next run). An upload without an exchange changes nothing | Recompute always | Main (S404-T4, #342) guards `if given`: it keeps a found symbol but never clears it on a market change, which breaks AC10 | 2 |

Decision 4 (which listings count as US) matters beyond this spec: once Faiz answers log 4, the main session adds a `specs/decisions.md` row.

## Data

None changes shape; no migration. `companies.price_symbol` (`String(30)`) gets values found by search: real data (what Faiz owns), already in `data-map.md`, kept until deleted. Search answers are never stored.

## API contracts

None new. `POST /api/holdings/file` (S404-T5) keeps its shape; only the store's symbol rule changes (decision 10).

## Logic and files

| File | Kind | Lines (estimate) |
|---|---|---|
| `backend/app/facts/market/isin_symbol.py` | pure | 110 |
| `backend/app/facts/market/yahoo_symbol.py` | pure, gains `market` | 37 to 50 |
| `backend/app/providers/yfinance_search.py` | outside call | 60 |
| `backend/app/jobs/symbol_lookup.py` | job step | 90 |
| `backend/app/records/imports/positions.py` | store fix | about 155 |

`Failed` comes from `close_batch.py`. T2 moves `_is_rate_limited` beside it, so the price provider and the search share one rule.

Reuse: no Aladdin file. Aladdin is not readable here, and the reuse manifest names no ISIN or search code (checked). Everything is a rewrite.

## Frontend and 3D

None: no screen, draw call, word or bundle change. Towers use S405's states.

## Dependencies

- Must merge first: S405-T2 (#314, PR #338: the D-045 row and the shared error rule) before T2. S404-T5 (#311, after S404-T4 #310) before T3. S405-T3 (#315) before T4.
- New libraries: none. `yf.Search` is part of pinned yfinance 1.7.0 (signature checked), same host as prices (D-045).
- Settings: none new.

## Test plan

Fixtures: made up (D-009). PIP, ISIN `NO000PIP0012` (valid; `NO000PIP0013` is not, checked), DEMO-1 to DEMO-5. A fake `search_listings` counts calls; outside calls fail. Unit tests sit in `backend/tests/unit/test_s406_isin_symbol.py` and `test_s406_search.py`. Integration tests sit in `backend/tests/integration/test_s406_symbol_lookup.py` and `test_s406_reupload.py`.

| AC | Level | Test name |
|---|---|---|
| S406-AC1 | unit, integration | `test_s406_ac1_pick_oslo_among_london_and_us`; `test_s406_ac1_found_symbol_priced_same_run` |
| S406-AC2 | unit, integration | `test_s406_ac2_pick_none_or_two`; `test_s406_ac2_no_single_match_stays_asleep` |
| S406-AC3 | unit, integration | `test_s406_ac3_isin_check_digit`; `test_s406_ac3_one_search_only_for_pip` |
| S406-AC4 | integration | `test_s406_ac4_found_symbol_not_searched_again`; `test_s406_ac4_ticker_rule_symbol_never_searched` |
| S406-AC5 | integration | `test_s406_ac5_not_found_searched_next_run_not_in_retry` |
| S406-AC6 | unit | `test_s406_ac6_clean_symbol_shapes` (all eight cases) |
| S406-AC7 | unit, integration | `test_s406_ac7_search_reads_symbol_and_exchange_only` (asks for zero news; a fake answer carries hostile news, names and links); `test_s406_ac7_hostile_text_never_stored_or_logged` |
| S406-AC8 | unit, integration | `test_s406_ac8_faulty_answer_is_failed`; `test_s406_ac8_rate_limit_skips_rest`; `test_s406_ac8_search_failure_not_an_outage` |
| S406-AC9 | unit, integration | `test_s406_ac9_counts_only_in_log` (all loggers, `yfinance` included, at DEBUG); `test_s406_ac9_sample_mode_sends_no_search` |
| S406-AC10 | integration, API | `test_s406_ac10_same_market_keeps_symbol`; `test_s406_ac10_market_change_clears_symbol`; `test_s406_ac10_upload_route_keeps_found_symbol`; `test_s406_ac10_cleared_symbol_searched_next_run`; `test_s406_ac10_isin_label_gives_null_symbol` |
| S406-AC11 | look | constitution-auditor reads the register and data-map rows in T2; `test_s406_ac11_register_names_isins` guards the words |
| S406-AC12 | manual | Faiz after the first real weekday run; `evidence.md` gives counts only |

## Reviewers this plan needs

`constitution-auditor` (rules 5, 7, 9: a new outbound field); `economy-checker` (`facts/market/`, the price job); `spec-checker`. No frontend path, so no `player-checker`.

## Rollback

Revert T4 (searches stop); then T3, T2 and T1, newest first. No migration. Found symbols stay and are correct or Asleep-safe. To clear them, Faiz runs one statement setting `price_symbol` to NULL where `ticker = isin`. The towers then go to Asleep.

## Risks and open questions

- Yahoo's search may not know many Oslo ISINs. Then those towers stay Asleep; AC12's counts show it.
- A wrong sole match remains possible. Fuzzy search is off. S405-AC6's currency check is a second guard.
- Log 2 and log 4 are open for Faiz. Cboe-listed funds stay unknown under the recommended US list.
- Muting the `yfinance` logger also hides its diagnostics; our counts by error type replace them.
- T3 edits `positions.py`, which S404-T4 changes in an unopened PR. T3 waits for S404-T5 to avoid a conflict.
- yfinance caches answers in memory (`lru_cache`, 64 entries) for the life of one process only. A run starts a new process, so a not-found ISIN is searched fresh each run.
