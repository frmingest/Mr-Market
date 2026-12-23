# S405 tasks: Real prices each weekday

Spec: `specs/405-weekday-prices/specification.md`, rev 3. Plan: `specs/405-weekday-prices/plan.md`.

## Tasks

Every task starts after S404's store (S404-T2). The job task (T3) also waits for S404's upload route (S404-T5), so for the broker sample through S404-T4.

- [x] S405-T1 The pure parts: Oslo summer time, run slot, price day (checked against `zoneinfo` where present), outcome per symbol, outage verdict, last closed bar, currency check (pence a mismatch), number checks (`Decimal(str(x))`, finite, above 0, NOK per USD at least 1, 10-decimal rounding), `pick_rate` (5 days accepted, 6 not); tests first (S405-AC2, S405-AC5 unit half, S405-AC6 unit half, S405-AC12 unit half, S405-AC16 rate half, S405-AC15) · after: S404-T2 · 4 h
- [x] S405-T2 Migration 0005 (`fetched_at`, `fx_rates`, `job_runs`), insert-once price and rate store, provider `latest_closes`; the Yahoo register and data-map rows in this PR, the first with the outside call; integration tests first on a fake source (S405-AC18, S405-AC3, S405-AC6, S405-AC10, S405-AC12) · after: T1, S404-T1 · 4 h
- [x] S405-T3 The `prices-daily` job: sample-mode exit, slot, one provider pass, store, `job_runs` row, one retry only after an outage, clean logs, a holiday gap over five days Asleep (S405-AC4, S405-AC5, S405-AC17, S405-AC14) · after: T2, S404-T5 · 4 h
- [x] S405-T4 Size from real prices in two currencies: new `world_rules_v2.py` (with `OWNER_CURRENCY`) and `size_v2.py`; v1 files unchanged, so v1 frames resolve; rates into the world answer. The same PR applies S401 rev 3 (`s401-rev3-for-s405-task.patch`: retire S401-AC12, add its replacement) and renames v1's tests off AC12. The PR body gives Faiz the two freeze lines (`sha256sum` of `size_v2.py` and `world_rules_v2.py`) to add to `.claude/frozen-versions.sha256` with his click (S405-AC7, S405-AC8, S405-AC16) · after: T2 · 4 h
- [x] S405-T5 The schedule: Railway cron service `mr-market-prices` (`railway.prices.json`), its data-map row, architecture section 9, Faiz's Railway setup steps · after: T3, S403-T5 (#214) · 2 h
- [ ] S405-T6 [manual] Look and judge: Faiz opens the live app after a weekday run and checks real prices, trading dates and sizes; one `evidence.md` line (S405-AC11) · after: T4, T5 · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S405-AC18 | T2 | integration |
| S405-AC2 | T1 | unit |
| S405-AC3 | T2 | integration |
| S405-AC4 | T3 | integration, unit |
| S405-AC5 | T1, T3 | unit, integration |
| S405-AC6 | T1, T2 | unit, integration |
| S405-AC7 | T4 | API |
| S405-AC8 | T4 | API, Vitest |
| S405-AC17 | T3 | API, integration |
| S405-AC10 | T2 | unit |
| S405-AC11 | T6 | manual |
| S405-AC12 | T1, T2 | unit, integration |
| S405-AC14 | T3 | unit, integration |
| S405-AC15 | T1 | unit |
| S405-AC16 | T1, T4 | unit, API |

## Found while building

- S405-T4: a converted size cites price and quantity, not the exchange rate or its date; a later task adds them.
- S405-T4: size v2 drops v1's statement-currency step (rev 2): no statements exist before S407.
