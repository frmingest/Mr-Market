# S601 plan: Prove the test harness, wake its sleeping layers, hold the clock

| | |
|---|---|
| Spec | `specs/601-test-layers/specification.md`, rev 1 |
| Spec issue | #31 |

## In plain words

Every check CI runs gets a test with a criterion ID. Three pieces of CI shell move into small tested scripts: the "CI passed" verdict, the run summary and the test-hook check.

Browser tests will sign in through the real login, with a CI secret you set once. A new nightly job runs the real server in sample mode on the CI machine. It times the world answer and runs the first long journey. A red night opens one GitHub issue, then adds the run link to it.

Five tasks wait for other specs: sample town, login and world answer.

Biggest risk: the retired-criterion rule could turn CI red. It waits until the login spec renames the old hello tests.

Undo: revert the task PRs. Nothing touches data.

## Decisions

| # | Decision | Not taken | Why | Rule |
|---|---|---|---|---|
| 1 | Inline CI logic moves to `scripts/ci_passed.py`, `e2e_summary.py`, `check_test_hook.py`, `check_throwaway.py`; standard library; tests in `scripts/tests/` | Keep shell | Shell is not unit-testable | 8 |
| 2 | `ci_passed.py` reads `toJSON(needs)`, the event and `ci.yml`. Job ids come from the same split as `test_ci_config.py` (body after `\njobs:\n`, `re.split(r"^  ([a-z0-9-]+):\s*$")`), no YAML parser. Only `pr-check` may skip, off pull requests. A job missing from `needs`, except `nightly*`, `e2e-report`, `ci-passed`, fails. The job gains a checkout and keeps `if: always() && github.event_name != 'schedule'` | Trust `needs` | AC6; today any skip passes on `main` | 12 |
| 3 | Retired marker: a criterion heading whose title, after the optional `(USn)`, starts with `retired` (`### S001-AC8 (US3): retired in rev 2, replaced by AC18`). The ID stays defined, needs no test; a test naming it fails: "S001-AC8 is retired in spec 001 but named in <file>" | A `[retired]` tag | Matches S001 rev 2 | 11 |
| 4 | Inner runs: `e2e/selftest/inner/*.inner.ts` under `selftest/inner.config.ts` (desktop, 390 x 844 touch; JSON to `test-results/inner/`). Outer specs `selftest/*.spec.ts` (project `selftest`) and `selftest/nightly/` (`selftest-nightly`) run it once in `beforeAll`, checking exit code and attachments | `test.fail()` | It hides a fixture that stopped biting | 8 |
| 5 | `SLOW_LIMIT_MS` 120 s to 90 s, pre-merge projects only. Text changes: `frontend/e2e/support/fixtures.ts` line 30 and line 10's "above 120 s" comment, `frontend/playwright.config.ts` line 20 comment, `docs/test-strategy.md` lines 40 and 129. The `visual` project's 120 s stays | Keep 120 | AC5 | — |
| 6 | New job `nightly-server` (schedule): Postgres 16 service, `alembic upgrade head`, uvicorn with `APP_ENV=test`, `SAMPLE_MODE=true`, `TEST_OWNER_PASSPHRASE` from secret `E2E_OWNER_PASSPHRASE`, a per-run `SESSION_SECRET` and S901's CI login limits (50, 200). Its database and server are local to the runner, never a deployed backend. Runs `selftest-nightly`, `slow`, timing. `nightly` keeps visual only | Server inside `nightly` | Baselines stay in their container | 9 |
| 7 | `e2e/nightly/world-timing.spec.ts` (`@slow`): 100 sequential signed-in `GET /api/world`, durations attached. `e2e_summary.py`: nearest-rank p95 against 300 ms, report-only; under 100, "not measured" | S401's `time_world.py` | Cookie stays in Playwright | 1, 2 |
| 8 | Journey `e2e/journeys/owner-session.spec.ts` (`@slow`): sign in, `/api/world` 200, `POST /api/auth/logout`, 401. Slow step adds `--pass-with-no-tests`; reporter `e2e/support/slowGate.ts` fails zero `@slow` tests: "No @slow journeys: the nightly slow step needs at least one" | "No tests found" | AC12 names the cause | — |
| 9 | Job `nightly-alert`: `needs: [nightly, nightly-server]`, `if: failure() && github.event_name == 'schedule'`, block `contents: read`, `issues: write`, `GH_TOKEN: ${{ github.token }}`. It checks out (it runs `scripts/nightly_issue.py`, which picks create or comment from open `nightly-red` issues). File level stays `contents: read` | Third-party action | No vendor | 7, 9 |
| 10 | Setup project `stack` signs in with Playwright's request API, `POST /api/auth/login` with `TEST_OWNER_PASSPHRASE`, trace, video and screenshot off; failure prints the status code only. State goes to `frontend/playwright/.auth/owner.json` (gitignored, no artifact path covers it), `PRE_MERGE` `storageState`. S901 sets `__Host-mm_session`; no test hard-codes the name, as S901 may drop the prefix in test mode | A login skip | S901-AC7 bars it | 9 |
| 11 | AC4: the main session writes five run links, push-to-"CI passed" minutes and the median in `evidence.md`; Faiz confirms | A timing script | One-off | 10 |

Proposed `specs/decisions.md` rows: 3 (the marker binds every spec) and 9.

## Data

None. Compliance registers: no change, as no package, asset, data source or stored fact is added.

## API contracts

None new; uses S901's `POST /api/auth/login`, `POST /api/auth/logout` and S401's `GET /api/world`.

## Frontend and 3D

`frontend/e2e/**`, `playwright.config.ts`: 0 draw calls, 0 bundle bytes, phone tier unchanged.

## Reuse

Nothing from Aladdin; scripts rewrite this repo's inline `ci.yml` steps. Every file stays under 400 lines.

## Dependencies

- No new line in any requirements or `package.json` file. `slowGate.ts` is tested by the AC12 inner run.
- T2 never merges before S901-T8 (S001 renames); T2's PR runs the rule against `main` and shows zero hits.
- S402 has no spec on `main` (draft, Spec issue #15). T7 and T9 start only after the S402 spec PR merges; T7 then waits for the S402 task that delivers `check_fixtures.py`.
- `SAMPLE_MODE` is S901-T1's (S901 defines it; S402 adds the town behind it).
- T8 waits for S901-T1 (settings, `SAMPLE_MODE`), S901-T4 (e2e server step, which S901 owns) and S901-T5 (login and `/api/auth/me`). T8 adds only sign-in setup and removes the warning. T9 and T10 also wait for S401-T5.
- Nightly: S901 changes only the pre-merge e2e job. `nightly-server` reuses the same server-start commands; whichever lands second rebases.
- Names: CI secret `E2E_OWNER_PASSPHRASE`; server setting `TEST_OWNER_PASSPHRASE` is set from it. Faiz sets the secret once.
- `ci.yml` edits need his click; S401 also edits it: rebase first.

## Test plan

| AC | Level | Test names | Fixture |
|---|---|---|---|
| S601-AC1 | unit | renamed `test_s601_ac1_ticked_task_without_its_test_fails`, `..._unknown_ac_in_a_test_fails`, `..._duplicate_and_misnumbered_ids_fail`; new `..._retired_id_in_a_test_fails`, `..._retired_criterion_needs_no_test` (`test_check_ac_coverage.py`) | temp specs folder |
| S601-AC2 | unit | renamed `test_s601_ac2_done_spec_with_every_ac_covered_passes`, `..._manual_ac_needs_evidence_not_a_test`, `..._done_spec_missing_a_test_fails`; new `..._done_number_with_no_spec_fails` | same |
| S601-AC3 | unit | renamed `test_s601_ac3_without_done_a_gap_is_only_listed`; new `..._two_specs_two_rows_with_counts`, `..._empty_folder_passes` | same |
| S601-AC4 | manual | `evidence.md` | decision 11 |
| S601-AC5 | unit, e2e | `test_s601_ac5_shard_step_stops_by_8_minutes_under_job_limit`, `..._reports_upload_after_a_timeout`, `..._journeys_stop_at_90_seconds`, `..._limit_text_matches_in_docs` (`test_time_limits.py`); "S601-AC5: a 91-second timeout without @slow fails naming the tag" | config as text; inner run |
| S601-AC6 | unit | `test_s601_ac6_all_green_passes`, `..._failed_fails`, `..._cancelled_fails`, `..._skipped_on_pr_fails`, `..._pr_check_skipped_on_main_passes`, `..._unwaited_pre_merge_job_fails` (fake job id), `..._exclusion_list_is_pinned`, `..._ci_passed_skips_schedule` (`test_ci_passed.py`) | made-up `needs`, temp workflow |
| S601-AC7 | unit | `test_s601_ac7_draw_calls_against_budget`, `..._taps_against_limit`, `..._eight_slowest`, `..._empty_section_not_measured`, `..._other_run_not_measured` (`test_e2e_summary.py`) | made-up merged report |
| S601-AC8 | e2e | "S601-AC8: three taps against two fail, each listed", "... uncaught page error fails", "... unlisted console error fails", "... demo-stack 5xx fails" (`selftest/fixtures-bite.spec.ts`) | inner run, desktop and phone |
| S601-AC9 | unit | renamed `test_s601_ac9_banned_word_is_found`, `..._unlisted_asset_fails`, `..._new_package_without_register_fails`; new `..._changed_frozen_file_fails`, `..._throwaway_file_fails`, `..._test_hook_in_bundle_fails` | temp dirs, temp git repo |
| S601-AC10 | unit | `test_s601_ac10_fixture_check_has_no_skip_guard` (`test_ci_config.py`) | `ci.yml` |
| S601-AC11 | e2e, unit | "S601-AC11: the stack signs in through the real login"; "S601-AC11: a pre-merge test starts signed in"; `test_s601_ac11_no_not_started_warning`, `..._auth_dir_ignored_and_not_uploaded`, `..._setup_project_records_nothing` | secret |
| S601-AC12 | e2e, nightly | "S601-AC12: no @slow test fails the slow step, naming it" | inner run |
| S601-AC13 | e2e, nightly; unit | "S601-AC13: 100 world requests give a p95 in the summary"; `test_s601_ac13_p95_nearest_rank`, `..._under_100_not_measured` | sample town |
| S601-AC14 | e2e, nightly | "S601-AC14: sign in, open the world answer, sign out @slow" | sample mode |
| S601-AC15 | unit | `test_s601_ac15_no_open_issue_creates_one`, `..._open_issue_gets_the_run_link` (`test_nightly_issue.py`); `..._only_alert_job_has_issues_write` (`test_ci_config.py`) | made-up issue list |

Task breakdown: `tasks.md`.

## Reviewers this plan needs

`constitution-auditor`; `player-checker` (`frontend/`). No economy path.

## Rollback

Revert task PRs, newest first; drop the secret with T8. No data is written.

## Risks and open questions

- AC13's sample town is S401-AC10's test town by companies (S402's). S401 reads them as stored rows; sample mode does not, so the nightly p95 misses database reads.
- S401's timing header is not named yet. T9 reads the header S401's plan names once it exists, else Playwright's measured duration.
- `__Host-` cookie on http://localhost, same open question as S901; not run here.
- Traces of signed-in tests carry a session cookie; it dies with the runner's database and per-run secret.
- Fork and Dependabot PRs get no secrets; their shards fail at sign-in.
- Inner runs add 30 to 60 s to one shard (AC4).
