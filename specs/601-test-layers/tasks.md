# S601 tasks: Prove the test harness, wake its sleeping layers, hold the clock

Spec: `specs/601-test-layers/specification.md`, rev 1. Plan: `specs/601-test-layers/plan.md`.

Each task is one PR; its tests come first, named by criterion. "Faiz clicks" means the PR edits
`.github/workflows/ci.yml`. "Waits" names another spec's work that must be on `main` first.

## Tasks

- [x] S601-T1 Coverage check: renamed tests, one row per spec, empty folder, "done" number with no spec (S601-AC1 renamed cases, S601-AC2, S601-AC3) · after: none · 2 h · #57
  Rename the old coverage tests to `test_s601_ac1_*`, `ac2_*`, `ac3_*` first; then add the new cases.
- [x] S601-T2 Retired-criterion rule (S601-AC1) · after: S601-T1; waits: S901-T8 (S001 renames) · 2 h · #58
  Marker as plan decision 3. Never merges before S901's rename task. The PR shows the rule run against `main` with zero hits.
- [x] S601-T3 "CI passed" script and guard tests (S601-AC6, S601-AC9) · after: none · 3 h · Faiz clicks · #60
  `ci_passed.py` per decision 2: same regex split as `test_ci_config.py`, a fake job id in a temp workflow, the pinned
  exclusion list, `ci-passed` keeps its schedule skip and gains a checkout. Add `check_test_hook.py` and
  `check_throwaway.py`; rename the words, licence and register tests to `test_s601_ac9_*`.
- [x] S601-T4 90-second rule and the inner-run harness (S601-AC5, S601-AC8) · after: none · 4 h · Faiz clicks · #61
  `SLOW_LIMIT_MS` to 90 s at the four places in decision 5, with `test_s601_ac5_limit_text_matches_in_docs`; `visual`
  stays 120 s. Build `selftest/inner.config.ts`, the `selftest` project, and add it to the shard command.
- [x] S601-T5 Run summary script (S601-AC7) · after: none · 3 h · Faiz clicks · #62
  `e2e_summary.py` replaces the inline summary step; include the p95 section (nearest rank, "not measured" under 100)
  with its two AC13 unit tests, so T9 only feeds it.
- [x] S601-T6 Red night opens or updates one issue (S601-AC15) · after: none · 2 h · Faiz clicks · #63
  `nightly_issue.py` and job `nightly-alert` (`needs: [nightly]` for now) per decision 9, with
  `test_s601_ac15_only_alert_job_has_issues_write`.
- [x] S601-T7 Sample-town comparison gates every run (S601-AC10) · after: none; waits: S402 spec PR merged (draft, Spec issue #15), then the S402 task that delivers `check_fixtures.py` · 1 h · Faiz clicks · #64
  Drop its `if [ -f ]` guard and its `FILE_GUARDS` entry.
- [x] S601-T8 Browser tests sign in through the real login (S601-AC11) · after: none; waits: S901-T1 (settings, `SAMPLE_MODE`), S901-T4 (e2e server step), S901-T5 (login, `/api/auth/me`) · 3 h · Faiz clicks; Faiz sets secret `E2E_OWNER_PASSPHRASE` once · #65
  Setup project per decision 10; add `frontend/playwright/.auth/` to `.gitignore`; remove the "NOT started" warning
  (`ci.yml` line 227). Tests: `..._auth_dir_ignored_and_not_uploaded`, `..._setup_project_records_nothing`,
  `..._no_not_started_warning`. Needs only login and one signed-in `/api/auth/me` request. S901 owns the server step;
  this task does not touch it. Server setting `TEST_OWNER_PASSPHRASE` is set from the secret.
- [x] S601-T9 Nightly real-server leg times the world (S601-AC13) · after: S601-T5, S601-T6, S601-T8; waits: S402 spec PR merged (draft, Spec issue #15), then S402's sample town; S401-T5; S401's timing header if named · 4 h · Faiz clicks · #66
  Job `nightly-server` per decision 6 (runner-local Postgres and server only); add it to `nightly-alert`'s `needs`.
  It reuses S901's pre-merge server-start commands; whichever lands second rebases.
  `world-timing.spec.ts` reads the header S401's plan names once it exists, else Playwright's measured duration.
- [x] S601-T10 First slow journey and the slow-step gate (S601-AC12, S601-AC14) · after: S601-T4, S601-T9; waits: S401-T5 · 3 h · Faiz clicks · #67
  `owner-session.spec.ts` and `slowGate.ts` per decision 8; the AC12 inner run is `slowGate.ts`'s test.
- [x] S601-T11 Five-run timing evidence (S601-AC4) · after: S601-T1 to S601-T10 · 1 h · #59
  Evidence only, no builder code. The main session records the next five PRs merged to `main` after T10 in
  `evidence.md` (decision 11). AC4 stays on the look-and-judge list.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S601-AC1 | S601-T1, S601-T2 | unit |
| S601-AC2 | S601-T1 | unit |
| S601-AC3 | S601-T1 | unit |
| S601-AC4 | S601-T11 | manual |
| S601-AC5 | S601-T4 | unit, e2e |
| S601-AC6 | S601-T3 | unit |
| S601-AC7 | S601-T5 | unit |
| S601-AC8 | S601-T4 | e2e |
| S601-AC9 | S601-T3 | unit |
| S601-AC10 | S601-T7 | unit |
| S601-AC11 | S601-T8 | e2e, unit |
| S601-AC12 | S601-T10 | e2e, nightly |
| S601-AC13 | S601-T9 (unit parts in T5) | e2e, nightly; unit |
| S601-AC14 | S601-T10 | e2e, nightly |
| S601-AC15 | S601-T6 | unit |

## Found while building

- #62: S601-T5 reads a report as "this run" only when its `stats.startTime` is under 3 hours old (`--max-age-hours`); a missing time counts as another run. The spec names no rule; an exact run id in the report metadata would be stricter.
