# S401 tasks: One world state

Spec: `specs/401-world-state/specification.md`, rev 1. Plan: `specs/401-world-state/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named with the
criterion it proves. A box is ticked in the task's own PR, and the line lists only criteria whose tests land in that PR.
"Faiz clicks" marks an edit to `.claude/` or CI that needs his approval in the session.

- [x] S401-T1 Wall and size rules, frozen as one version (S401-AC11, S401-AC12) · after: none · 4 h · engine-builder · Faiz clicks · #20
- [x] S401-T2 World schema, input reader, places and the tag (S401-AC7, S401-AC8) · after: S401-T1, S402-T1 · 3 h · engine-builder · #21
- [x] S401-T3 World built from inputs, with fog (first half of S401-AC3; same-body half of S401-AC4) · after: S401-T2 · 3 h · engine-builder · #22
- [x] S401-T4 Tables, migration and the fact gatherer (setup, no criterion) · after: S401-T3 · 3 h · engine-builder · #23
- [x] S401-T5 The world address, closed when signed out (S401-AC1, S401-AC5, S401-AC6, S401-AC9) · after: S401-T4, S402-T1, S901's session dependency · 3 h · engine-builder · #24
- [x] S401-T6 Fixed contract and generated browser types (S401-AC2) · after: S401-T5 · 3 h · engine-builder · Faiz clicks · #25
- [x] S401-T7 Lint that keeps rules out of the browser (S401-AC4) · after: S401-T6 · 2 h · world-builder · #26
- [x] S401-T8 Real mood and price-age limit from S501 (S401-AC3) · after: S401-T3, S402-T4, S501-T1 · 2 h · engine-builder · #27
- [x] S401-T9 Server timing script and its CI step (S401-AC10 tooling) · after: S401-T6 · 1.5 h · engine-builder · Faiz clicks · #28

Blocked lines:

- T2 to T5 are blocked until S402 has tasks and S402-T1 is merged. T2 and T5 use its file reader directly.
- T5, the session-dependency task, is blocked until S901 lands. Nothing is stubbed.
- `.github/workflows/ci.yml` has two writers, S601 and this spec (T6, T9). Rebase on `main` before the edit.
- The 15-query and 150 KB gzip limits (AC5) are asserted in `test_world_api.py` and run in normal CI.

What each task holds:

- **S401-T1.** Add `backend/app/engine/tables/world_rules_v1.py` (edges as exact `Decimal`s, provenance line from
  Aladdin `backend/app/domain/game_mapping/v1.py` at `7ced1af`), `world_rules/wall_v1.py` and `world_rules/size_v1.py`.
  Tests first, in `backend/tests/unit/test_wall_rule.py` and `test_size_rule.py`, every case in the plan's AC11 and AC12
  rows, plus these from the plan-gate check:
  - a fund without a statement skips the currency step and is sized;
  - a non-fund with no statement is unpriced;
  - the priced total counts only fully priced companies: A = 100 plus an unpriced position, B = 100, C = 100 gives B
    the exact share 1/2 (`Fraction`), and A unknown;
  - reason lines for 1.004x (brick) and 0.996x (granite);
  - display rounding of reason lines runs in its own `Decimal` context, separate from the compare context that traps
    `Inexact`; a test proves rounding a figure never raises and never changes a comparison.

  Faiz clicks: three lines in `.claude/frozen-versions.sha256`, one per rule file, in this PR.
- **S401-T2.** Add `backend/app/schemas/world_v1.py`, replacing the 665-line unused game schema, with the validator
  that refuses a fact without source and as-of or a reason. Add `backend/app/world/` inputs (S402-T1's file reader),
  places_v1, etag, and a build that assembles places, towers and the note. Tests first, in
  `backend/tests/unit/test_world_build.py`: the AC7 pair and the AC8 empty town.
- **S401-T3.** Add the fog paths to the build, the mood stub and `price_age_stub.py` (`PRICE_AGE_LIMIT_DAYS = 5`). The
  mood stub returns Masked with "Mr Market's mood rule is not built yet" and `rules_version.mood` null. Tests first, in
  `test_world_build.py`: no worth range, no statement and no price in full; the stale-price cases' price and size
  fog, with their Asleep mood left to T8; `..._six_day_price_unpriced` (AC3 first half);
  `test_s401_ac4_same_inputs_same_body_and_etag`.
- **S401-T4.** Add `backend/app/models/world_facts.py` (`WORLD_TABLES`, money as `Numeric`), one migration chained to the
  head at build time (up, down, up in CI only), `gather.py` and `RealSource` in `sources.py`. No real rows outside
  tests. Update `docs/compliance/data-map.md`. Setup for T5; its tests prove the gatherer, not a criterion.
- **S401-T5.** Add `backend/app/api/world.py`, the `get_world_source` seam (real source only; S402 adds `SAMPLE_MODE`),
  the router and `TimingMiddleware` in `backend/app/main.py` (S901 may have created it), and the AC5 write watcher.
  Tests first, in `backend/tests/integration/test_world_api.py`, the plan's AC1, AC5, AC6 and AC9 names. Edit
  `docs/architecture.md` sections 3, 4, 5, 7 and 13.
- **S401-T6.** Add `backend/scripts/export_openapi.py`, committed `contract/openapi.json`, `openapi-typescript` as a dev
  dependency, `gen:types`, `frontend/src/api/types.gen.ts` and `frontend/src/api/types.gen.test.ts`. Add its row to
  `docs/compliance/third-party-register.md` once the licence is checked; the PR does not ship without it. Tests first:
  `test_s401_ac2_response_matches_schema`, `..._openapi_is_current`, Vitest "S401-AC2: types.gen.ts matches the
  contract" in `types.gen.test.ts`. Faiz clicks: `.github/workflows/ci.yml` gains `export_openapi --check` and
  `gen:types` with `git diff --exit-code`.
- **S401-T7.** Edit `frontend/eslint.config.js` as the plan's table says. Tests first, in
  `frontend/src/lint/worldLint.test.ts`: the four "S401-AC4: ..." cases. The practice yard (S102) has no folder
  until S305; the ignore follows that name, and the "skips the practice yard" test uses it.
- **S401-T8.** Replace the mood stub with S501's mood rule and `price_age_stub.py` with S501's limit; set
  `rules_version.mood`. Add the Asleep fog cases to a new `test_world_asleep.py` first, which completes AC3. If S501's limit is
  not 5 days, the six-day test changes in this PR.
- **S401-T9.** Add `backend/scripts/time_world.py` (stdlib GETs, cookie from `WORLD_COOKIE`, never printed; prints count,
  p50, p95) and its unit test first, which checks no cookie or amount reaches the output. Faiz clicks: a reporting-only
  timing step in `.github/workflows/ci.yml`, never a PR gate. The p95 is measured by hand until S601's nightly job takes
  it.

## AC coverage

One task closes each criterion; named parts land earlier. AC10 is closed by Faiz's evidence, not a task.

| AC | Closed by | Level | Test file, or who looks and the evidence line | Also (earlier parts) |
|---|---|---|---|---|
| S401-AC1 | S401-T5 | API | `backend/tests/integration/test_world_api.py` | |
| S401-AC2 | S401-T6 | API and Vitest | `test_world_api.py`; `frontend/src/api/types.gen.test.ts` | |
| S401-AC3 | S401-T8 | unit | `backend/tests/unit/test_world_build.py`, `test_world_asleep.py` (T8) | T3: first half (three fog cases in full, stale-price fog, six-day price); T8: Asleep |
| S401-AC4 | S401-T7 | lint unit | `frontend/src/lint/worldLint.test.ts` | T3: same inputs, same body and ETag |
| S401-AC5 | S401-T5 | API | `test_world_api.py` (15 queries, 150 KB gzip, normal CI) | |
| S401-AC6 | S401-T5 | API | `test_world_api.py` | |
| S401-AC7 | S401-T2 | unit | `test_world_build.py` | |
| S401-AC8 | S401-T2 | unit | `test_world_build.py` | |
| S401-AC9 | S401-T5 | API | `test_world_api.py` | S402 re-proves the sample half |
| S401-AC10 [manual] | evidence by Faiz, at look-and-judge after S401-T9 | manual | Faiz. `evidence.md`: "S401-AC10, date, Faiz: `time_world.py`, N requests (100 or more), p50, p95 in ms, test stack"; no cookie or amounts | T9: the script; S601 later runs it nightly |
| S401-AC11 | S401-T1 | unit | `backend/tests/unit/test_wall_rule.py` | |
| S401-AC12 | S401-T1 | unit | `backend/tests/unit/test_size_rule.py` | |
| S401-AC13 | S405-T4 (rev 3) | unit | `backend/tests/unit/test_size_rule.py` | AC12's tests move here; v1's tests stay, for v1 frames |

S401-AC10 goes on the sprint's look-and-judge list. Its evidence line is needed before the spec can close, not before
T9 merges.

## Found while building

None yet.
