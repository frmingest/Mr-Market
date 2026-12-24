# S405 plan: Real prices each weekday

| | |
|---|---|
| Spec | `specs/405-weekday-prices/specification.md`, rev 4 |
| Spec issue | #303 |

## In plain words

A job runs each weekday at 18:30 Oslo time. It asks Yahoo for the last close of each company you own, plus exchange rates into kroner. Each price keeps its market's trading date. If Yahoo is down, nothing is stored and the job tries once more at 19:30.

Two choices for you. The job is a second small Railway service, started three times a day. Sizes now convert dollars into kroner with the stored rate; with no rate, that size stays unknown.

Biggest risk: Yahoo is unofficial and unlicensed, fine only while you are the one player. Undo: switch the service off; towers age to Asleep.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Job `prices-daily` in `app.jobs.JOBS`, started by a second Railway cron service, `mr-market-prices` (`railway.prices.json`, `30 16,17,18 * * *` UTC), through S403-T5's `job` entrypoint. Oslo hour 18 runs, 19 retries, else exit 0, one log line | `run-due` every 15 minutes (architecture section 9); one service for both jobs | Railway cron is UTC: three starts cover both seasons; 96 a day buy nothing. Weekends are decided in tested code (AC2) | 7, 8 |
| 2 | Oslo time from a pure EU summer-time rule (last Sunday of March to last Sunday of October, 01:00 UTC) in `backend/app/facts/market/oslo_clock.py` | stdlib `zoneinfo` | Runtime `python:3.12-slim` (`Dockerfile` line 26) may lack zone files (no Docker here to check); `requirements.txt` has no `tzdata`, pandas 3.0.5 pulls it only on Windows (checked), so `ZoneInfo("Europe/Oslo")` may raise; `tzdata` is a new dependency. A test compares with `zoneinfo` for 2026 to 2040 where zone files exist | 1, 7 |
| 3 | Retry memory in `job_runs`, unique (job, day, slot): 19:30 runs only if 18:30 says `outage` (AC14; other errors are `failed`, never retried); a third start stops | Infer from stored prices | An all-unknown run also stores nothing | 2, 8 |
| 4 | `YFinanceMarketDataProvider.latest_closes(symbols, now)`, per symbol (`Ticker.history(period="5d")`, `rate_limit.py`): a close (value, currency, trading date), empty, or an error type. Pure `close_batch.py`: rate-limited or nothing priced is an outage (AC4); empty while another priced is unknown (AC5); another error fails the run. NULL `price_symbol` is never sent | `yf.download` | It blurs per-symbol errors; about 25 calls a run | 2, 5 |
| 5 | The trading date is the bar's exchange date; a bar from a session still open is dropped (pure `last_closed_bar`), so a US price at 18:30 Oslo is the prior close | Run date; newest bar | AC12, log 2 | 2 |
| 6 | Numbers: `Decimal(str(x))` for every provider float, finite and above 0, else refused and counted. Rates are NOK per unit; NOK per USD below 1 is refused (`RATE_FLOOR`; no JPY floor). Rounded to 10 decimals (`ROUND_HALF_EVEN`) in code before insert, never by Postgres: 10.9 stays 10.9; 0.0712345678 keeps 9 significant digits | float; DB rounding | AC15 | 1, 2 |
| 7 | Currency: the price's own currency must equal the file's (AC6). Yahoo's `GBp` (pence) never equals one: a mismatch, counted | Divide by 100 | London has no symbol yet (S404); a guess is worse than Asleep | 2 |
| 8 | Insert once on the unique keys; never updated or copied forward | Upsert | A stored price is what the source said | 2 |
| 9 | One rate per non-NOK price currency, `USDNOK=X` (S404's `yahoo_symbol.py`); all-NOK holdings: no FX call or row. `OWNER_CURRENCY = "NOK"` in `engine/tables/world_rules_v2.py` | A setting | Log 1; one home (ET-2) | 1, 3 |
| 10 | Rate choice, pure `pick_rate(rates, pair, today)`: the newest rate dated on or before `today` (Oslo price day, passed in); age `today - as_of` in whole calendar days: 5 accepted, 6 refused; later dates ignored. A Monday USD close with Tuesday's rate is accepted | Match rate date to price date | S501's 5-day limit (log 5); AC16 | 1, 2 |
| 11 | New `engine/world_rules/size_v2.py`, `engine/tables/world_rules_v2.py` (v1 edges copied); `rules_version.world_rules` is `world_rules_v2`; v1 files unchanged, so v1 frames still resolve. v2 drops v1's statement-currency step: no statements exist in real mode before S407, and conversion makes it unneeded. No usable rate: unpriced, counted in step 3 like a stale price (1 NOK and 1 USD company: half, PIP keeps its size; 1 NOK and 2 USD: "too few prices"). Walls and moods never use a rate | Delete v1; leave no-rate companies out of the half count | Rule 3; the half rule stops shares looking bigger than they are | 1, 2, 3, 8 |

S401 rev 3 (AC12 retired, AC13 added, steps 2 and 3 as decision 11) lands in T4. Decision 1 changes architecture section 9: the main session adds a `specs/decisions.md` row.

## Data

Migration `0005_prices_fx.py` (revises 0004), up/down/up in CI. Public market data and run counts; no holdings.

| Table / field | Change |
|---|---|
| `price_points.fetched_at` | new, `DateTime(tz)`, nullable |
| `fx_rates` | new: id, `as_of` date, `base`, `quote` (`String(3)`), `rate` `Numeric(28,10)`, `source`, `fetched_at`; unique (`as_of`, `base`, `quote`) |
| `job_runs` | new: id, `job`, `day`, `slot`, `started_at`, `finished_at`, `outcome`, `counts` (numbers only); unique (`job`, `day`, `slot`) |

`tests/statement_watch.py` gains `PRICE_TABLES = ("fx_rates", "job_runs")`. Retention: "UNKNOWN - owner: Faiz".

## API contracts

None new. `GET /api/world` reads `fx_rates` in one more query (15 or fewer, S401-AC5); shape unchanged (AC8).

## Logic and files

New pure modules in `backend/app/facts/market/`: `oslo_clock.py` (offset, slot, price day), `close_batch.py` (outcomes, outage, last closed bar, currency and number checks), `fx_pick.py`. New: `prices_store.py` (insert once), `jobs/prices_daily.py`, `jobs/runs.py`; `JOBS` gains `prices-daily`. Changed: `providers/yfinance_provider.py` (318 to about 380 lines), `world/gather.py`, `inputs.py`, `build.py` (rates in, `size_v2`).

Job order: sample mode (exit 0); slot; companies and pairs; one provider pass; judge; store; `job_runs` row; exit 1 on `outage` or `failed`. Logs: counts only.

Reuse: the manifest maps Aladdin `services/market_data/price.py`, `fx.py`, `currency_check.py` to `facts/market/` and `services/job_status.py` to `jobs/runs.py`. Aladdin is not readable here; the builder checks each path, then ports with a provenance line, or rewrites.

## Frontend and 3D

None: no screen, draw call or bundle change.

## Dependencies

- Must merge first: S404-T1, S404-T2, S404-T5 (so through S404-T4, the broker sample). T5 waits on S403-T5 (#214).
- New libraries: none. Yahoo data via yfinance 1.7.0 (pinned, D-045); its register and data-map rows change in T2, the first PR with the outside call (AC10).
- New service: Railway cron service `mr-market-prices` (decision 1). Railway is already registered; no new licence; usage-billed on the current plan, seconds a day (estimate). Same image and `DATABASE_URL`: it can read all stored data (companies, quantities, prices) and sends only symbols and FX pairs out. T5 adds its `data-map.md` row and Faiz's setup steps.
- Settings: none new.

## Test plan

Fixtures: made-up PIP (NOK), DEMO-1 to DEMO-3 (D-009); fake `latest_closes`; outside calls fail.

| AC | Level | Test name |
|---|---|---|
| S405-AC18 | integration | `test_s405_ac18_prices_and_rate_stored_once`; `test_s405_ac18_nok_only_needs_no_rate` |
| S405-AC2 | unit | `test_s405_ac2_run_day_and_price_day` (with DST edges); `test_s405_ac2_rule_matches_zoneinfo` |
| S405-AC3 | integration | `test_s405_ac3_holiday_keeps_trading_date` |
| S405-AC4 | integration, unit | `test_s405_ac4_outage_stores_nothing_and_fails`; `test_s405_ac4_log_names_nothing`; `test_s405_ac4_six_day_price_asleep`; `test_s405_ac4_holiday_gap_over_five_days_asleep` |
| S405-AC5 | integration, unit | `test_s405_ac5_unknown_ticker_not_outage`; `test_s405_ac5_null_symbol_never_sent` |
| S405-AC6 | integration, unit | `test_s405_ac6_currency_mismatch_stores_nothing`; `test_s405_ac6_pence_is_a_mismatch` |
| S405-AC7 | API | `test_s405_ac7_fresh_price_no_range_masked` |
| S405-AC8 | API, Vitest | `test_s405_ac8_one_price_no_move`; "S405-AC8: price words hold no move" |
| S405-AC17 | API, integration | `test_s405_ac17_upload_and_world_routes_call_nobody`; `test_s405_ac17_sample_mode_job_calls_nothing` |
| S405-AC10 | unit | `test_s405_ac10_price_source_registered` |
| S405-AC11 | manual | Faiz after a weekday run; `evidence.md` line |
| S405-AC12 | integration, unit | `test_s405_ac12_trading_date_not_run_date`; `test_s405_ac12_open_session_bar_dropped` |
| S405-AC16 | API, unit | `test_s405_ac16_two_currency_sizes`; `test_s405_ac16_rate_age_five_ok_six_not`; `test_s405_ac16_monday_close_tuesday_rate`; `test_s405_ac16_no_rate_counts_unpriced` (1 of 2 keeps PIP, 1 of 3 too few) |
| S405-AC14 | unit, integration | `test_s405_ac14_one_retry_after_outage_only`; `test_s405_ac14_no_third_run` |
| S405-AC15 | unit | `test_s405_ac15_plausible_rate` (10.9 exact; NaN, infinity, 0, -1, 0.9 refused); `test_s405_ac15_jpy_size_rate_kept` |

`test_size_rule.py` (T4): S401-AC13 tests, with `test_s401_ac13_usd_price_usd_statement_priced`, `test_s401_ac13_v1_frame_resolves_by_v1`; v1 tests renamed off AC12.

## Reviewers this plan needs

`constitution-auditor`; `economy-checker`; `spec-checker`. No frontend path, so no `player-checker`.

## Rollback

Switch off `mr-market-prices`; revert task PRs newest first; `alembic downgrade` to 0004. Towers age to Asleep.

## Risks and open questions

- A Yahoo change shows as Asleep. Open-bar detection relies on Yahoo's session-end field; AC11 checks it live.
- Question for Faiz (D-064): size from real prices now, with v1's 15/7/3% tiers (D-021)? Recommended: yes; S401 out of scope says damping first.
- Mostly USD holdings and no rate: "too few prices" until the next rate.
- S105's what-changed may read `world_rules_v2` as a change; T4 checks it.
