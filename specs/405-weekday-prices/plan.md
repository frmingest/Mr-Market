# S405 plan: Real prices each weekday

| | |
|---|---|
| Spec | `specs/405-weekday-prices/specification.md`, rev 1 |
| Spec issue | #303 |

## In plain words

A job runs each weekday at 18:30 Oslo time. It asks Yahoo for the last close of each company you own, plus exchange rates into kroner. Each price keeps its market's trading date. If Yahoo is down, nothing is stored and the job tries once more at 19:30.

Two choices for you. The job is its own Railway service. Sizes now convert dollars into kroner with the stored rate; with no rate, that size stays unknown.

Biggest risk: Yahoo is unofficial and unlicensed, fine only while you are the one player. Undo: switch the service off; towers age to Asleep.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | Job `prices-daily` in `app.jobs.JOBS`, started by a second Railway cron service, `railway.prices.json`, schedule `30 16,17,18 * * *` (UTC), through S403-T5's entrypoint `job` branch. Oslo hour 18 is the first run, 19 the retry, else exit 0 with one log line | `run-due` every 15 minutes (architecture section 9); one service for both jobs | Railway cron is UTC: three starts cover both runs in both seasons. 96 starts a day buys nothing yet. Every day: the weekend rule lives in tested code (AC2) | 7, 8 |
| 2 | Oslo time from a pure EU summer-time rule (last Sunday of March to last Sunday of October, 01:00 UTC), `backend/app/facts/market/oslo_clock.py` | `zoneinfo` | The slim image may lack time-zone files (not checked); `tzdata` would be a new dependency | 1, 7 |
| 3 | Retry memory in a `job_runs` table, unique on (job, day, slot): at 19:30 the job runs only if the 18:30 row says `failed`; a third start finds both rows and stops | Infer from stored prices | An all-unknown run also stores nothing. The reuse manifest maps Aladdin's `services/job_status.py` to `jobs/runs.py` with this table | 2, 8 |
| 4 | Provider change: `YFinanceMarketDataProvider.latest_closes(symbols, now)` asks per symbol (`Ticker.history(period="5d")`, under `rate_limit.py`) and returns each raw outcome: a close (value, currency, trading date), empty, or an error type. Pure `close_batch.py` judges: a rate-limit error, or nothing priced, is an outage (AC4); empty while another priced is unknown (AC5); another per-symbol error makes the run `failed`. NULL `price_symbol` (S404) is never sent | `yf.download` | It blurs per-symbol errors. About 25 calls a run | 2, 5 |
| 5 | The trading date is the bar's exchange date. A bar from a session still open (before Yahoo's regular-session end) is dropped, so a US price at 18:30 Oslo is the prior close. Pure `last_closed_bar` | The run date; the newest bar | AC12, log 2 | 2 |
| 6 | Insert once; the unique keys decide, as in S403's store. Never updated or copied forward | Upsert | A stored price is what the source said | 2 |
| 7 | FX: one rate per non-NOK price currency, symbol `USDNOK=X` (S404's `yahoo_symbol.py`), stored as NOK per unit. `OWNER_CURRENCY = "NOK"` lives in `engine/tables/world_rules_v2.py`, read by job and size rule | A setting | Log 1; one home (ET-2) | 1, 3 |
| 8 | S401 rev 3 (retire AC12, add AC13, wording cut, tasks.md row) lands in T4's PR with the test renames: new `size_v2.py`, step 2 converting by the newest stored rate within S501's 5-day limit, else unknown, "no exchange rate for USD". `world_rules_v2.py` copies v1's size edges; `rules_version.world_rules` becomes `world_rules_v2`; walls unchanged. `size_v1.py` goes: frames store no size, none was drawn on real data (ET-18), no freeze line exists (checked) | Keep `size_v1.py` unused | Untested code breaks rule 8; tests may not name retired S401-AC12 | 1, 2, 3, 8 |

Decision 1 changes architecture section 9 (no `run-due` yet): the main session adds a `specs/decisions.md` row.

## Data

Migration `backend/alembic/versions/0005_prices_fx.py` (revises 0004), up/down/up in CI.

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `price_points.fetched_at` | new, `DateTime(tz)`, nullable (older rows are test rows) | public market data | 0005 |
| `fx_rates` | new: id, `as_of` date, `base`, `quote` (`String(3)`), `rate` `Numeric(28,10)`, `source`, `fetched_at`; unique (`as_of`, `base`, `quote`) | public market data | 0005 |
| `job_runs` | new: id, `job`, `day`, `slot`, `started_at`, `finished_at`, `outcome`, `counts` (numbers only); unique (`job`, `day`, `slot`) | no holdings | 0005 |

`tests/statement_watch.py` gains `PRICE_TABLES = ("fx_rates", "job_runs")`; `WORLD_TABLES` stays seven. Retention: "UNKNOWN - owner: Faiz".

## API contracts

None new. `GET /api/world` reads `fx_rates` in one more query (15 or fewer, S401-AC5); shape unchanged (AC8).

## Logic and files

| File | Change |
|---|---|
| `backend/app/facts/market/oslo_clock.py` | new, pure: Oslo offset, run slot, price day (AC2, AC14) |
| `backend/app/facts/market/close_batch.py` | new, pure: outcome per symbol, outage verdict, last closed bar, currency check (AC4 to AC6, AC12) |
| `backend/app/facts/market/prices_store.py` | new: insert once |
| `backend/app/jobs/prices_daily.py`, `jobs/runs.py`, `jobs/__main__.py` | new job; `job_runs` access; `JOBS` gains `prices-daily` |
| `backend/app/providers/yfinance_provider.py` | `latest_closes` (318 lines to about 380) |
| `backend/app/engine/tables/world_rules_v2.py`, `engine/world_rules/size_v2.py` | new; `size_v1.py` removed (decision 8) |
| `backend/app/world/gather.py`, `inputs.py`, `build.py` | rates into the inputs; `size_v2` |
| `railway.prices.json`; `docs/architecture.md` section 9; `docs/compliance/third-party-register.md`, `data-map.md` | schedule; register row (AC10) |

Job order: sample mode (exit 0); slot; newest snapshot's companies and FX pairs; one provider pass; judge; store; `job_runs` row; exit 1 on `failed`. Logs: counts by outcome and error type.

Reuse: the manifest maps Aladdin `services/market_data/price.py`, `fx.py`, `currency_check.py` to `facts/market/`. Aladdin is not readable from this session; the builder checks each path, then ports the refresh half with a provenance line, or rewrites.

## Frontend and 3D

None: no screen, no draw call, no bundle change. Price words already come from S501.

## Dependencies

- Must merge first: S404-T1 (symbol rule, columns), S404-T2 (store), S404-T5 (upload route, AC9). T5 waits on S403-T5 (Railway entrypoint `job` branch, #214).
- New libraries or services: none. Yahoo data via yfinance 1.7.0 (pinned, D-045); the register row changes (AC10).
- Settings: none new. Faiz creates the Railway service; T5 lists his steps.

## Test plan

Fixtures: made-up PIP (NOK), DEMO-1 to DEMO-3 (D-009); fake `latest_closes`; outside calls fail.

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S405-AC1 | integration | `test_s405_ac1_prices_and_rate_stored_once` | PIP, DEMO-3, USD to NOK |
| S405-AC2 | unit | `test_s405_ac2_run_day_and_price_day` (January, July, both weekend days, both DST edges) | fixed UTC instants |
| S405-AC3 | integration | `test_s405_ac3_holiday_keeps_trading_date` | previous close |
| S405-AC4 | integration, unit | `test_s405_ac4_outage_stores_nothing_and_fails`; `test_s405_ac4_log_names_nothing`; `test_s405_ac4_six_day_price_asleep` | failing source |
| S405-AC5 | integration, unit | `test_s405_ac5_unknown_ticker_not_outage`; `test_s405_ac5_null_symbol_never_sent` | empty DEMO-2 |
| S405-AC6 | integration | `test_s405_ac6_currency_mismatch_stores_nothing` | EUR answer |
| S405-AC7 | API | `test_s405_ac7_fresh_price_no_range_masked` | no worth range |
| S405-AC8 | API, Vitest | `test_s405_ac8_one_price_no_move`; "S405-AC8: price words hold no move" | two days of PIP |
| S405-AC9 | API, integration | `test_s405_ac9_read_and_upload_never_call_out`; `test_s405_ac9_sample_mode_job_calls_nothing` | S401-AC5's watcher |
| S405-AC10 | unit | `test_s405_ac10_price_source_registered` (reads the register: yfinance, D-045, no "decision pending") | the register |
| S405-AC11 | manual | Faiz after a weekday run; `evidence.md` line | live app |
| S405-AC12 | integration, unit | `test_s405_ac12_trading_date_not_run_date`; `test_s405_ac12_open_session_bar_dropped` | 2027-01-12 run |
| S405-AC13 | API | `test_s405_ac13_two_currency_sizes` | with and without rate |
| S405-AC14 | unit, integration | `test_s405_ac14_one_retry_after_outage_only`; `test_s405_ac14_no_third_run` | `job_runs` rows |

S401-AC13 is proven in `backend/tests/unit/test_size_rule.py` (T4).

## Build order (for `/tasks`)

T1 clock and batch judge, pure (AC2, AC5, AC12 halves). T2 migration 0005, store, provider method (AC1, AC3, AC6). T3 job and `job_runs` (AC4, AC9, AC14). T4 size v2 and gather, applying S401 rev 3 (AC7, AC8, AC13). T5 schedule, register, architecture, after S403-T5 (AC10). T6 AC11, Faiz looks. Each 2 to 4 hours.

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (FX conversion, rate age, trading date); `spec-checker`. No `player-checker`: no frontend path.

## Rollback

Switch off the Railway prices service; revert task PRs newest first; `alembic downgrade` to 0004 drops `fx_rates`, `job_runs` and `fetched_at`. Stored prices stay; towers age to Asleep after five days.

## Risks and open questions

- A Yahoo change shows as Asleep, never invented.
- Open-bar detection relies on Yahoo's session-end field; AC11 checks it live.
- Question for Faiz (D-064): size towers from real prices now, with v1's 15/7/3% share tiers? Recommended: yes; the tiers already act as a coarse band (D-021). Or keep sizes unknown until a damped-size spec.
- Oslo companies reporting in USD stay unpriced (S401 step 3).
- S105's what-changed may read the new rule version as a change; T4 checks it.
