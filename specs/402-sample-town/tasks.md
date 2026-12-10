# S402 tasks: The sample town

Spec: `specs/402-sample-town/specification.md`, rev 1. Plan: `specs/402-sample-town/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named with the
criterion it proves. A box is ticked in the task's own PR, and the line lists only criteria whose tests land in that PR.
"Faiz clicks" marks an edit to `.claude/` or CI that needs his approval in the session.

- [x] S402-T1 Made-up name list, town file, input models and reader (S402-AC3) · after: none · 3 h · engine-builder · #100
- [x] S402-T2 Sample mode serves the town through S401's build (S402-AC1, S402-AC2; AC4 without moods) · after: S402-T1, S401-T5 · 3 h · engine-builder · #101
- [x] S402-T3 Sample writes refused, signed out sees nothing, real tables untouched (S402-AC6, S402-AC7, S402-AC9) · after: S402-T2, S401-T5 · 3 h · engine-builder · #102
- [x] S402-T4 One generated browser copy, checked in CI (S402-AC5) · after: S402-T2 · 2 h · engine-builder · #103
- [ ] S402-T5 Six moods in the town, then the town file frozen (S402-AC4) · after: S402-T4, S401-T8, the S501-AC3 revision · 1.5 h · engine-builder · Faiz clicks

Blocked lines:

- S401-T2 and S401-T5 wait for S402-T1. Do T1 first; it needs nothing.
- T2 and T3 wait for S401-T5 (the world route, the `get_world_source` seam and the write watcher).
- T5 waits for the S501-AC3 revision (moods accept `COIN`) and S401-T8 (S501's moods in the build). Until both land,
  every sample tower is Masked and the six-moods test fails by design; it is not skipped or stubbed.
- AC8 waits for an S301 follow-up revision: a criterion that draws S401's towers and shows Practice when mode is
  `sample`. AC8 is judged once that criterion is built, not by a task here.
- S901 gate: T3 comes after S901-T3 (`SessionGate` in `backend/app/main.py`) and adds the guard just before it, so 401
  comes before 403.
- S601-T7 removes the CI skip on `check_fixtures --check` once T4 merges. T4 does not edit CI.
- S402-T4 merges before S401-T8. S401-T8 changes the town's answer, so it must run `check_fixtures --write`, or
  `--check` turns CI red; the S401-T8 builder reads this line.

What each task holds:

- **S402-T1.** Add `docs/compliance/made-up-names.txt` (30 or more `Name|TICKER` lines plus `Pip's Lemonade|PIP`),
  `backend/app/world/fixtures/sample_town_v1.json` (inputs only, with `provenance` and the place "later" reason, every
  AC4 case laid in), `backend/app/world/sample_town.py` with the input models and `load_sample_town()` (S401-T2 imports
  both), and pure `backend/app/world/sample_check.py`. `SampleSource` waits for T2. Tests first, in
  `backend/tests/unit/test_sample_town.py`: the plan's five AC3 names, each with a broken copy that fails. Add the
  data-map line and fix `docs/architecture.md` section 7. The officer's hand check of the name list is noted in the PR.
- **S402-T2.** Add `SampleSource` and make `get_world_source` in `backend/app/world/sources.py` return it when
  `cfg.sample_mode`. Tests first: the AC1 pair (with `EXPECTED_NOTE_V1`) in
  `backend/tests/integration/test_sample_world_api.py`; the four AC2 names; in `test_sample_town.py` every AC4 name
  except `..._six_moods`.
- **S402-T3.** Add `backend/app/world/sample_guard.py` (pure `normalise`, `refuses_write`, the middleware) and add it in
  `main.py` just before `SessionGate`. Move `_all_routes` from `backend/tests/api/test_s901_gate.py` to
  `backend/tests/route_walk.py` as `all_routes`; the S901 test imports it and still passes. Add `reads=True` to
  `backend/tests/statement_watch.py`. Tests first: the AC7 names (the guard table in
  `backend/tests/unit/test_sample_guard.py`), the AC6 pair and the AC9 test in `test_sample_world_api.py`.
- **S402-T4.** Add `backend/scripts/check_fixtures.py` (AC3 checks, then `--write` or `--check`, first differing key
  named) and run `--write` to create `fixtures/worlds/sample-town.json`; the folder does not exist before this.
  Change the `MM_WORLD` default in `frontend/e2e/support/fixtures.ts` line 117 (`WORLD_FILE`) to `"sample-town"`, and
  `docs/test-strategy.md` section 5 to the new file name. Tests first, in `backend/tests/unit/test_check_fixtures.py`:
  the three AC5 names. `player-checker` runs for the `fixtures.ts` edit.
- **S402-T5.** Add `..._six_moods` to `test_sample_town.py` first (at least one tower per non-Masked mood). Fix the town
  file only if a mood case is missing, then rerun `check_fixtures --write`. Faiz clicks: one line for
  `sample_town_v1.json` in `.claude/frozen-versions.sha256`, in this PR, after the generated file matches. A later
  change is `sample_town_v2.json`.

## AC coverage

One task closes each criterion; named parts land earlier. AC8 is closed by Faiz's evidence, not a task.

| AC | Closed by | Level | Test file, or who looks and the evidence line | Also (earlier parts) |
|---|---|---|---|---|
| S402-AC1 | S402-T2 | API | `backend/tests/integration/test_sample_world_api.py` | |
| S402-AC2 | S402-T2 | API and unit | `test_sample_world_api.py` (AST scan of `backend/app` inside it) | |
| S402-AC3 | S402-T1 | unit | `backend/tests/unit/test_sample_town.py` | T4: the same checks run in `check_fixtures` |
| S402-AC4 | S402-T5 | unit | `test_sample_town.py` | T2: every case except the six moods |
| S402-AC5 | S402-T4 | unit and CI | `backend/tests/unit/test_check_fixtures.py`; CI `check_fixtures --check` | S601-T7 removes the skip |
| S402-AC6 | S402-T3 | API | `test_sample_world_api.py` | |
| S402-AC7 | S402-T3 | API and unit | `test_sample_world_api.py`; `backend/tests/unit/test_sample_guard.py` | |
| S402-AC8 [manual] | evidence by Faiz, at look-and-judge after S402-T5 and the S301 revision is built | manual | Faiz. `evidence.md`: "S402-AC8, date, Faiz: walked the sample town; sizes, wall states, a fogged tower seen; names read as made up" | |
| S402-AC9 | S402-T3 | API | `test_sample_world_api.py` | |

S402-AC8 goes on the sprint's look-and-judge list once the S301 revision is built. Its evidence line is needed before
the spec can close, not before T5 merges.

## Found while building

None yet.
