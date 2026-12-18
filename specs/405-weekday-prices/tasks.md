# S405 tasks: Real prices each weekday

Spec: `specs/405-weekday-prices/specification.md`, rev 1. Plan: `specs/405-weekday-prices/plan.md`.

## Tasks

Every task starts after S404's store (S404-T2); the job task also waits for S404's upload route (S404-T5).

- [ ] S405-T1 The pure clock and batch judge: Oslo summer time, run slot, price day, outcome per symbol, outage verdict, last closed bar, currency check; tests first (S405-AC2, S405-AC5 unit half, S405-AC12 unit half) · after: S404-T2 · 3 h
- [ ] S405-T2 Migration 0005 (`fetched_at`, `fx_rates`, `job_runs`), insert-once price and rate store, provider `latest_closes`; integration tests first on a fake source (S405-AC1, S405-AC3, S405-AC6, S405-AC12) · after: T1, S404-T1 · 4 h
- [ ] S405-T3 The `prices-daily` job: sample-mode exit, slot, one provider pass, store, `job_runs` row, one retry only after an outage, clean logs (S405-AC4, S405-AC5, S405-AC9, S405-AC14) · after: T2, S404-T5 · 4 h
- [ ] S405-T4 Size from real prices in two currencies: `world_rules_v2.py` with `OWNER_CURRENCY`, `size_v2.py`, rates into the world answer, `size_v1.py` removed. The same PR applies S401 rev 3 (retire S401-AC12, add its replacement, the wording cut, S401's tasks.md row) and renames the tests in `test_size_rule.py` (S405-AC7, S405-AC8, S405-AC13) · after: T2 · 4 h
- [ ] S405-T5 The schedule: `railway.prices.json`, architecture section 9, register and data-map rows, Faiz's Railway setup steps (S405-AC10) · after: T3, S403-T5 (#214) · 2 h
- [ ] S405-T6 [manual] Look and judge: Faiz opens the live app after a weekday run and checks real prices, trading dates and sizes; one `evidence.md` line (S405-AC11) · after: T4, T5 · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S405-AC1 | T2 | integration |
| S405-AC2 | T1 | unit |
| S405-AC3 | T2 | integration |
| S405-AC4 | T3 | integration, unit |
| S405-AC5 | T1, T3 | unit, integration |
| S405-AC6 | T2 | integration |
| S405-AC7 | T4 | API |
| S405-AC8 | T4 | API, Vitest |
| S405-AC9 | T3 | API, integration |
| S405-AC10 | T5 | unit |
| S405-AC11 | T6 | manual |
| S405-AC12 | T1, T2 | unit, integration |
| S405-AC13 | T4 | API |
| S405-AC14 | T3 | unit, integration |

## Found while building

- none yet
