# S401 tasks: One world state

Spec: `specs/401-world-state/specification.md`, rev 1. Plan: `specs/401-world-state/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test. A box is ticked in
the task's own PR, and the line lists only criteria whose tests land in that PR. "Faiz clicks" marks a task that edits
a guarded file (`.claude/frozen-versions.sha256` or `ci.yml`).

- [ ] S401-T1 Wall and size rules, frozen as version 1 (S401-AC11, S401-AC12) · after: none · 4 h · engine-builder · Faiz clicks
- [ ] S401-T2 Schema, input reader, pure build, ETag, mood stub (S401-AC3 Masked, unsurveyed and unknown cases; S401-AC4 unit; S401-AC7, S401-AC8) · after: S401-T1, S402's input-file task (not written yet) · 4 h · engine-builder
- [ ] S401-T3 Fact tables, migration, gather (setup, no criterion) · after: S401-T2 · 3 h · engine-builder
- [ ] S401-T4 Route, source seam, write watcher (S401-AC1, S401-AC5, S401-AC6, S401-AC9) · after: S401-T3, S901's session task (not written yet) · 3 h · engine-builder
- [ ] S401-T5 Contract, generated types, register row, CI check (S401-AC2) · after: S401-T4 · 3 h · engine-builder · Faiz clicks
- [ ] S401-T6 Lint against judging in the frontend (S401-AC4 lint) · after: S401-T5 · 2 h · world-builder
- [ ] S401-T7 S501's mood in place of the stub (S401-AC3 Asleep cases) · after: S401-T2, S501's mood task (not written yet) · 2 h · engine-builder
- [ ] S401-T8 Server timing script and report-only CI step (S401-AC10, manual) · after: S401-T5 · 1.5 h · engine-builder · Faiz clicks

What each task holds:

- **S401-T1.** `backend/app/engine/tables/world_rules_v1.py` (edges from Aladdin `backend/app/domain/game_mapping/v1.py`),
  `backend/app/engine/world_rules/wall_v1.py`, `size_v1.py`, with `test_wall_rule.py` and `test_size_rule.py`. Three
  lines in `.claude/frozen-versions.sha256`.
- **S401-T2.** `backend/app/schemas/world_v1.py` (replaces the unused Aladdin schema); `backend/app/world/` inputs,
  build, places_v1, etag. The mood stub returns Masked with its reason; `test_world_build.py`.
- **S401-T3.** `backend/app/models/world_facts.py` (`WORLD_TABLES`), one migration, `backend/app/world/gather.py`
  (one tower per company). `docs/compliance/data-map.md`. Migration up, down, up runs in CI only.
- **S401-T4.** `backend/app/world/sources.py` (`RealSource`, `get_world_source`), `backend/app/api/world.py`, router
  and `TimingMiddleware` in `backend/app/main.py`; `test_world_api.py` with the AC5 watcher. `docs/architecture.md`
  sections 3, 4, 5, 7 and 13.
- **S401-T5.** `backend/scripts/export_openapi.py`, `contract/openapi.json`, `openapi-typescript` (dev) and
  `frontend/src/api/types.gen.ts`; its row in `docs/compliance/third-party-register.md`; the two `ci.yml` checks; the AC2 API tests added to
  `test_world_api.py`.
- **S401-T6.** `frontend/eslint.config.js` rules and `worldLint.test.ts`. The practice yard ignore follows S305's folder.
- **S401-T7.** Swap the stub for S501's mood, reading the 5-day age limit from `world_rules_v1.py`; add the Asleep
  cases to `test_world_build.py`.
- **S401-T8.** `backend/scripts/time_world.py` and a `ci.yml` step that only reports. Faiz runs 100+ requests and logs
  p95 in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S401-AC1 | S401-T4 | API |
| S401-AC2 | S401-T5 | API, Vitest |
| S401-AC3 | S401-T2 (Masked, unsurveyed, unknown), S401-T7 (Asleep) | unit |
| S401-AC4 | S401-T2 (same body, same ETag), S401-T6 (lint) | unit, lint |
| S401-AC5 | S401-T4 | API, CI gate |
| S401-AC6 | S401-T4 | API |
| S401-AC7 | S401-T2 | unit |
| S401-AC8 | S401-T2 | unit |
| S401-AC9 | S401-T4 | API |
| S401-AC10 [manual] | S401-T8 | manual |
| S401-AC11 | S401-T1 | unit |
| S401-AC12 | S401-T1 | unit |

S401-AC10 goes on the sprint's look-and-judge list: Faiz times the stack and logs p95 in `evidence.md`, until S601's
nightly job.

## Found while building

None yet.
