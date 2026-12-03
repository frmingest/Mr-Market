# S001 plan: From the kit to a live "hello" page

| | |
|---|---|
| Spec | `specs/001-bootstrap/specification.md`, rev 1 |
| Spec issue | #3 |

## In plain words

We build one small web page that says "hello". It runs on Railway, from `main`. The page also answers one address,
/version, with the commit it was built from. After every merge, a read-only test waits up to 5 minutes for that commit.
Then it opens the page as a phone would. If something is wrong, the test turns red and names one cause. It never
changes anything.

Two choices for you. First, the code for later 3D work moves to a waiting folder, as the backend code already did. Second, until the
API exists, CI skips starting a backend there is none of, and says so.

Biggest risk: Railway takes longer than 5 minutes to build. The test then says red although nothing broke.

Undo: revert the PR and redeploy the old build in Railway. No data exists.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | One Railway service, `web`: `frontend/Dockerfile` (Vite build, then nginx). No backend service | Add a FastAPI `/health` now | Spec: minimum is one frontend service. API is S401 | 7, 11 |
| 2 | /version is a static file. A Vite plugin writes `dist/version.json` at build time. nginx maps `location = /version` to it, JSON type, `Cache-Control: no-store` | A small server route; nginx env substitution at start | "Fixed at build" (spec). No server code. Without the exact `location`, the page fallback would answer /version with HTML and status 200 | 2 |
| 3 | Commit source: `RAILWAY_GIT_COMMIT_SHA` (Railway system variable, declared as `ARG` in the Dockerfile), else `GITHUB_SHA` (CI builds). First 7 characters, lowercase, only if it is 7 to 40 hex characters; otherwise `"unknown"` | A typed version; a Docker build arg set by hand | Never typed (AC9). CI e2e can then assert the real value too | 1, 2 |
| 4 | Move code with no spec yet to `reuse-parts/frontend/`: `src/` (78 files of 3D code), `scripts/assets/` (7), `e2e/regression/`, `e2e/support/guard.ts`, `e2e/scene/example-scene.spec.ts`, `e2e/journeys/taps.spec.ts`, and the old `e2e/setup/stack.setup.ts` | Install the 3D stack now; hide the files from tsc and Vitest | Same as the backend precedent (`reuse-parts/README.md`, merged in PR #2). These files import three, rapier, gltf-transform or a missing `support/api.ts`. `example-scene.spec.ts` names S001-AC1, AC2, AC4 and AC5 for a made-up yard: that is false coverage for this spec | 7, 8, 11 |
| 5 | Vite `publicDir: false` until S301 | Ship `public/models/` | The licence texts there name twitter.com, patreon.com and others. `scan_bundle.py` would fail on them. The hello page needs no model | 9 |
| 6 | A baseline Alembic revision, `backend/alembic/versions/0000_baseline.py`, with no tables. S401's `0001_initial` sets `down_revision = "0000_baseline"` | Skip the down/up step while there is no migration | The migrations job then runs every step for real (upgrade, downgrade one, upgrade, one head). It is red on `main` today at "Newest migration reverses cleanly" (run 47176637122) | 8 |
| 7 | E2E job: the uvicorn start and the backend `/health` wait run only if `backend/app/main.py` exists. Otherwise the step prints a `::warning::`. Postgres, `pip install` and `alembic upgrade head` still run. Playwright runs real hello tests | Write a stub API; switch the job off | No backend exists to start. The condition is the file itself, so it opens on its own when S401 adds `main.py`. A unit test pins this. Same pattern as ci.yml lines 97 to 100, merged in PR #2 | 11, 12 |
| 8 | The smoke workflow runs on a push to `main`, a manual run and the daily schedule. It no longer runs on `deployment_status` | Keep `deployment_status` | A failed deploy sends no success status, so today it produces no run at all. A push always produces a run, so a failed deploy turns red as "stale commit" | 10 |
| 9 | Railway redeploys on every push to `main`: no watch paths, "Wait for CI" off | Watch paths on `frontend/**` | Otherwise a docs-only merge leaves /version on an older commit, and the smoke turns red | 10 |

Two rows for `specs/decisions.md` (the main session adds them): decision 7 (when a CI step may wait for a missing file)
and decision 9 (every merge redeploys).

## Data

None. No table and no stored field. The baseline revision creates only Alembic's own `alembic_version` table, and only
in CI's throw-away Postgres. Real data: none.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /version` | none | 200, `application/json`, `{"commit":"abc1234"}` or `{"commit":"unknown"}`, `Cache-Control: no-store` | none: a static file | public until S901, and S901 keeps it public (spec constraint) |
| `GET /` | none | 200, `index.html`: `lang="en"`, title "Mr Market", visible text "hello", icon `data:,` (so the browser asks for no favicon) | unknown paths fall back to `index.html` (kept for S301 routes) | public until S901 |

There are no formulas and no money numbers. Rule 1 applies only to the commit function, which is tested.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `index.html`, `src/main.tsx`, `src/App.tsx` (one `<main>` with "hello") | new | no 3D: no draw-call change, no phone tier |
| JS bundle | React 18 and react-dom only | estimate about 45 kB gzip, not measured here. CI budget: all of `dist/assets/*.js`, gzipped, at most 80 kB. S301 raises it, with a measurement |

## Dependencies

- Merge first: none. S003 (branch protection) runs beside this spec. AC4 and AC5 only collect its evidence.
- New packages: runtime `react`, `react-dom` (18). Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`,
  `@playwright/test` (exact version, no caret), `eslint`, `@eslint/js`, `typescript-eslint`, `globals`, `@types/react`,
  `@types/react-dom`, `@types/node`. All are part of the stack in section 3 or its linters, and all are MIT or Apache-2.0
  (the builder checks this with `licence_report.py`). None sends data anywhere. The PR body says
  `Third-party register: no change, build and UI tools send nothing`.
- Settings, by name only: Railway system variable `RAILWAY_GIT_COMMIT_SHA` (nobody sets it by hand) and `PORT`
  (Railway sets it). GitHub repository variable `SMOKE_BASE_URL`. The smoke needs no secret. `SMOKE_API_URL` and
  `SMOKE_API_KEY` are dropped.

## Build: files and reuse

Aladdin was not reachable from this session. So "from" below means a file the kit already copied into this repo,
checked with `ls`. Each reused file keeps a provenance comment naming its source. In the Dockerfile that comment is
line 2, because line 1 must stay `# syntax=`.

| File | Change | Source |
|---|---|---|
| `frontend/package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.node.json`, `eslint.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx` | new | rewrite |
| `frontend/vite.config.ts` | new: version plugin (build, dev and preview), `publicDir: false`, Vitest includes only `src/**` and `build/**` (the default would also pick up Playwright specs) | rewrite |
| `frontend/build/commitVersion.ts` and `.test.ts` | new, pure: `commitFromEnv(env)`, `versionBody(commit)` | rewrite |
| `frontend/Dockerfile` | `ARG RAILWAY_GIT_COMMIT_SHA` added. `VITE_API_BASE_URL` and `VITE_API_KEY` removed (a key in the bundle breaks rule 9). nginx gets `location = /version` | `frontend/Dockerfile` (from Aladdin's) |
| `frontend/railway.json` | new: Dockerfile builder, health check path `/version`. Key names checked against Railway's docs by the builder | rewrite |
| `frontend/playwright.config.ts` | port value fills its FILL. Smoke base URL comes from `SMOKE_BASE_URL`, at 390 x 844 with touch | in repo |
| `frontend/e2e/setup/stack.setup.ts` | rewritten: the frontend answers `/` and `/version` | idea from the parked original |
| `frontend/e2e/journeys/hello.spec.ts` | new: pre-merge copies of the AC8, AC9 and AC16 checks, tagged `@phone`. With three tests, each of the three shards gets at least one | rewrite |
| `frontend/e2e/smoke/smoke.spec.ts` | rewritten for hello. Keeps the route guard that stops every request that is not a GET | `frontend/e2e/smoke/smoke.spec.ts` (from Aladdin's) |
| `scripts/smoke_live.py` | new, standard library only: pure `classify(polls, expected, deadline)` and `name_cause(...)`, plus a thin GET-only poll loop | rewrite |
| `scripts/pr_links.py` | new, pure: reads `Spec: S001, rev N` and `Task: S001-Tn` from a PR body, finds the newest Revisions row and the ticked task box | rewrite |
| `backend/alembic/versions/0000_baseline.py` | new, empty upgrade and downgrade | rewrite |
| `.github/workflows/ci.yml`, `smoke.yml`, `.pre-commit-config.yaml` | below | in repo |
| `reuse-parts/README.md`, `docs/architecture.md` sections 4, 10 and 11 | the frontend parking note; /version, `SMOKE_BASE_URL`, baseline revision | in repo |
| `specs/001-bootstrap/evidence.md` | lines for AC2, AC4, AC5 and AC11 | new |

Every file stays under 150 lines. `ci.yml` is already 462 lines, an existing file the kit made. This plan adds about
10 lines to it and splits nothing.

## CI: every FILL marker, and how each job goes green

| Where | Value |
|---|---|
| ci.yml:8 | header sentence about FILL markers removed |
| ci.yml:37 and :433 | `mcr.microsoft.com/playwright:v<X>-noble`, where X is the exact `@playwright/test` version. A unit test checks that all three match |
| ci.yml:92 and :186 | the switches `settings.py` can turn off: `RESEARCH_PROVIDER`, `FUNDAMENTALS_PROVIDER`, `ESEF_INDEX_PROVIDER`, `ANNOUNCEMENTS_PROVIDER`, `NEWSWEB_FILING_PROVIDER`, `LLM_FALLBACK_PROVIDER`, all `none`. `MACRO_DATA_PROVIDER: none` is dropped ("none" is not a value it accepts). S401 rewrites this list when it trims the settings |
| ci.yml:95 | "FILL: command." removed. The command is already on line 96. The fixture guard stays: S401 owns the script |
| ci.yml:142, :211, :439 | `frontend`, path checked |
| ci.yml:162 | a real step: JS bundle gzip at most 80 kB, number written to the run summary |
| ci.yml:451 | the marker goes. `continue-on-error` stays, as D-038's report-only exception, with a comment saying so |
| pre-commit:3 | the comment now says the revs equal CI's gitleaks 8.30.1 and `ruff==0.16.8` in `backend/requirements-dev.txt`. Both match today. A unit test checks both |

How each job goes green: hygiene, backend and secrets are green on `main` today. Frontend, dependencies and e2e-report
fail today only because `package-lock.json` is missing. Migrations goes green through decision 6. E2E goes green
through decision 7, with real tests. `ci-passed` keeps all eight jobs in its `needs`. Nightly is not part of "CI passed".
It stays red ("no tests found") until S601 adds `@slow` and visual tests. Making it pass with no tests would hide lost
tests later.

## Smoke (`smoke.yml`)

The workflow has `permissions: contents: read` and no `gh`, `git push` or POST. Its steps:

1. Check out the code.
2. `python3 scripts/smoke_live.py wait`. It sends GET `/version` every 10 s. The deadline is
   `head_commit.timestamp` plus 5 minutes (on a manual or daily run, the job start plus 5 minutes). The expected
   commit is `${GITHUB_SHA::7}`, the first 7 characters. `git rev-parse --short=7` can print more than 7 when a short
   sha is ambiguous.
3. Set up Node, install the packages and the Chromium browser.
4. Run the Playwright `smoke` project.
5. A step that runs when an earlier one failed writes the cause to the run summary.

The cause is exactly one of:
- `no answer in 5 minutes`
- `stale commit: live abc1234, expected def5678 (deploy failed or not finished)`, including `live unknown`
- `hello missing`
- `page check failed: <test>`, for the other checks in AC8 and AC16

The workflow only reports and is never a required check.

## Test plan

| AC | Level | File: test name | Task |
|---|---|---|---|
| S001-AC1 | unit (hygiene) | `scripts/tests/test_s001_gate.py`: `test_s001_ac1_every_guard_hook_is_present_and_wired` | T3 |
| S001-AC2 | manual | `evidence.md`: PR #2 and its test result | T3 |
| S001-AC3 | unit | `scripts/tests/test_ci_config.py`: `test_s001_ac3_no_fill_marker_in_ci_or_precommit`, `test_s001_ac3_no_job_switched_off` (no `if: false`; `continue-on-error` only in nightly visual; `ci-passed` needs all eight jobs; the only guard is keyed on `backend/app/main.py`), `test_s001_ac3_pinned_versions_agree` | T1 |
| S001-AC4, AC5 | manual | `evidence.md`: output of `gh api repos/frmingest/Mr-Market/branches/main/protection` | T3 |
| S001-AC6 | unit | `test_s001_gate.py`: `test_s001_ac6_missing_template_is_named`, `..._missing_spec_line_is_named`, `..._missing_task_line_is_named` (loads `.claude/hooks/check_pr.py` without changing it) | T3 |
| S001-AC7 | unit, then the CI PR check on the hello PR | `scripts/tests/test_pr_links.py`: `test_s001_ac7_body_names_spec_rev_and_task` | T3 |
| S001-AC8 | e2e smoke, plus a pre-merge copy | `smoke.spec.ts`: "S001-AC8 the page says hello over https at 390x844, with no redirect and no outside fetch"; `hello.spec.ts` same; `App.test.tsx`: "S001-AC8 App renders hello" | T2, T1 |
| S001-AC9 | unit, e2e smoke | `commitVersion.test.ts`: "S001-AC9 a full sha gives 7 characters", "... no sha gives unknown", "... a malformed sha gives unknown"; `smoke.spec.ts`: "S001-AC9 /version names the merge commit" | T1, T2 |
| S001-AC10 | unit (contract) | `scripts/tests/test_smoke_read_only.py`: `test_s001_ac10_smoke_specs_abort_non_get`, `test_s001_ac10_poller_sends_only_get`, `test_s001_ac10_workflow_cannot_write` | T2 |
| S001-AC11 | manual | `evidence.md`: Faiz on his phone | after T2 |
| S001-AC12 | checker | `truth-checker` in `/verify`. No test is possible (see risks) | none |
| S001-AC13, AC14 | unit, applied by `spec-checker` | `test_pr_links.py`: `test_s001_ac13_rev_equals_newest_revisions_row`, `test_s001_ac14_task_box_ticked_in_the_pr` | T3 |
| S001-AC15 | unit, e2e smoke | `scripts/tests/test_smoke_live.py`: `test_s001_ac15_silent_is_no_answer`, `..._old_commit_is_stale`, `..._unknown_is_stale`, `..._hello_failure_is_hello_missing`, `..._one_cause_only` | T2 |
| S001-AC16 | e2e smoke, plus a pre-merge copy | "S001-AC16 title is Mr Market and lang is en" | T2, T1 |
| S001-AC17 | CI, plus unit | the gitleaks job; `scan_bundle.py` on `dist`; `test_ci_config.py`: `test_s001_ac17_dockerfile_takes_no_key_argument` | T1 |

Task outline for `tasks.md`. The IDs must be written as `S001-T1`, because `check_pr.py` looks for that text:
- **T1** hello page, /version, Railway config, moving the parked code, CI fills, baseline revision. Up to 4 h.
- **T2** smoke workflow and spec, `smoke_live.py`. 3 h.
- **T3** gate tests, `pr_links.py`, evidence lines. 2 h.

## Reviewers this plan needs

- `constitution-auditor`: decisions 6 and 7, the "honest green" point.
- `player-checker`: the paths under `frontend/`.
- `economy-checker`: not needed, nothing touches the economy.
- No compliance register change. No new vendor, and none of the packages sends data.

## Rollback

Revert T2, then T1. In the Railway dashboard, redeploy the previous build, or delete the service. The baseline
revision holds no data. Nothing is written anywhere.

## Risks and open questions

- If Railway builds for more than 5 minutes, the smoke turns red falsely. Measure the first deploy. If it takes over
  4 minutes, revise the spec, not the code.
- If Railway does not pass `RAILWAY_GIT_COMMIT_SHA` to the Docker build, /version says `unknown`. The smoke then turns
  red as `stale commit: live unknown`. The failure is visible, not hidden.
- AC12 cannot have an automated test. `check_ac_coverage.py` will list it as missing once the spec is Done. Fix it in
  the spec: mark it `[manual]`, with the truth-checker's line as its evidence.
- T1's own deploy is checked only when T2 merges, because the new smoke arrives with T2. Until then the status stays
  "merged". The old smoke may post one red "variables missing" run.
- The nightly run stays red until S601.
- T1 sits at the 4-hour limit.
- S301 inherits two things: `publicDir: false` and the licence-text hosts in `scan_bundle.py`.
- What S401 and S901 inherit: the `web` service and its nginx file (S401 adds `/api`, named by `API_UPSTREAM`); the
  self-opening backend start in e2e; the `0000_baseline` revision; `SMOKE_BASE_URL`. S901 keeps /version public.
- Things Faiz does by hand (names only):
  - in Railway, create the project and the `web` service from `frontend/`, using `frontend/railway.json`. Then make a
    public domain, leave auto-deploy on, turn "Wait for CI" off, and set no watch paths;
  - set the GitHub variable `SMOKE_BASE_URL`;
  - check the region and backups (D-044);
  - switch on branch protection (S003) and paste its output;
  - look at the page on his phone (AC11).

  No secret goes in the repo.
