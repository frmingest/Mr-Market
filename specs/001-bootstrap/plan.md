# S001 plan: From the kit to a live "hello" page

| | |
|---|---|
| Spec | `specs/001-bootstrap/specification.md`, rev 1 |
| Spec issue | #3 |

## In plain words

We build one small web page that says "hello". It runs on Railway, from `main`. A version address tells you which
commit is running. After every merge, a read-only test waits up to 5 minutes for that commit. Then it opens the page as
a phone would. If something is wrong, it turns red and names one cause. It never changes anything.

Two choices for you. Code for later 3D work moves to a waiting folder, as the backend code did. Until the API exists,
CI does not start a backend, and says so.

Biggest risk: Railway builds for longer than 5 minutes, and the test turns red although nothing broke.

Undo: revert the PRs and redeploy the old build in Railway. No data exists.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Replaced by S901 plan decision 2 (one service, FastAPI serves the build). Was: one Railway service, `web`: `frontend/Dockerfile` (Vite build, then nginx). No backend service | Add a FastAPI `/health` now | Spec: one frontend service. The API is S401 | 7, 11 |
| 2 | /version is a static file. A Vite plugin writes `dist/version.json` at build time. nginx has `location = /version`, JSON type, `Cache-Control: no-store` | A server route; nginx env substitution at start | "Fixed at build". Without the exact `location`, the page fallback answers /version with HTML and status 200 | 2 |
| 3 | Commit source: `RAILWAY_GIT_COMMIT_SHA` (declared as `ARG` in the Dockerfile), else `GITHUB_SHA` (CI builds). Taken lowercase, first 7 characters, only if it is 7 to 40 hex characters; otherwise `"unknown"` | A typed version | Never typed (AC9). The CI e2e run then checks the real value too | 1, 2 |
| 4 | Code with no spec yet moves to `reuse-parts/frontend/`: `src/` (78 files of 3D code), `scripts/assets/` (7), `e2e/regression/`, `e2e/support/guard.ts`, `e2e/scene/example-scene.spec.ts`, `e2e/journeys/taps.spec.ts`, the old `e2e/setup/stack.setup.ts` | Install the 3D stack now; hide the files from tsc and Vitest | Same as the backend (`reuse-parts/README.md`, PR #2). They import three, rapier, gltf-transform or a missing `support/api.ts`. `example-scene.spec.ts` names S001-AC1, AC2, AC4 and AC5 for a made-up yard: false coverage for this spec | 7, 8, 11 |
| 5 | `fixtures.ts`, `playtest/look.spec.ts` and `perf/budgets.json` stay | Move them too | `fixtures.ts` has no missing import, and the hello tests use its `problems` fixture. `look.spec.ts` compiles and runs only with `PLAYTEST=1`. `budgets.json` is data that nothing in S001 reads | 8 |
| 6 | Vite `publicDir: false` until S301 | Ship `public/models/` | The licence texts there name twitter.com, patreon.com and others, so `scan_bundle.py` would fail. The page needs no model | 9 |
| 7 | An empty baseline migration, `backend/alembic/versions/0000_baseline.py`. S401's `0001_initial` uses it as `down_revision` | Skip the down/up step | Every migrations step then runs for real. It is red on `main` today (run 47176637122) | 8 |
| 8 | E2E: start uvicorn and wait for `/health` only if `backend/app/main.py` exists, else print `::warning::`. Postgres, `pip install` and `alembic upgrade head` still run | A stub API; switch the job off | No backend exists. The file itself is the condition, so the step opens alone when S401 adds it. Same pattern as the fixture guard, ci.yml `run:` lines 98 to 100 | 11, 12 |
| 9 | Smoke runs on a push to `main`, a manual run and the daily schedule, not on `deployment_status` | Keep `deployment_status` | A failed deploy sends no success status and produced no run. A push always gives a run | 10 |
| 10 | Every push to `main` redeploys: no watch paths, "Wait for CI" off | Watch `frontend/**` | Otherwise a docs merge leaves /version on an older commit and the smoke turns red | 10 |

Recorded in `specs/decisions.md` as D-050 (a CI step may wait for a missing file), D-051 (every merge redeploys) and D-052 (parking the frontend in `reuse-parts`).

## Data

None. The baseline migration creates only Alembic's `alembic_version` table, in CI's throw-away Postgres.

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /version` | none | 200, `application/json`, `{"commit":"abc1234"}` or `{"commit":"unknown"}`, `no-store` | none: a static file | public; S901 keeps it public |
| `GET /` | none | 200, `index.html`: `lang="en"`, title "Mr Market", text "hello", icon `data:,` (no favicon request) | unknown paths fall back to `index.html` | public until S901 |

No formulas exist. The commit function is the only logic, and it is tested.

## Frontend and 3D

No 3D: no draw-call change, no phone tier. New packages: runtime `react@18`, `react-dom@18`. Dev: `vite@5`,
`@vitejs/plugin-react`, `typescript`, `vitest`, `@playwright/test` (exact version), `eslint`, `@eslint/js`,
`typescript-eslint`, `globals`, `@types/react`, `@types/react-dom`, `@types/node`. All are in the stack or its
linters. None sends data, so the PR body says `Third-party register: no change, build and UI tools send nothing`. Licences
are reported by `scripts/licence_report.py` in T1; the builder records the result.
Bundle: about 45 kB gzip (an estimate). The CI budget is 80 kB gzip for `dist/assets/*.js`; S301 raises it with a
measurement.

## Build: files and reuse

Aladdin was not reachable from this session. "From" means a file the kit already copied into this repo, checked with
`ls`. Reused files keep a provenance comment. `frontend/Dockerfile` line 2 is a description, not a provenance line: if the
file is reused from Aladdin, T2 adds the provenance line after `# syntax=`. Every file stays under
150 lines, except the generated lockfile. `ci.yml` (462 lines, made by the kit) gains about 10 lines.

| File | Change | Source |
|---|---|---|
| `frontend/package.json`, lockfile, `tsconfig*.json`, `eslint.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx` | new | rewrite |
| `frontend/vite.config.ts` | new in T1: `publicDir: false`, Vitest includes only `src/**` (the default would also collect Playwright specs). T2 adds the version plugin (build, dev, preview) | rewrite |
| `frontend/src/version/commitVersion.ts` and its test | new in T2, pure; under `src/` so Vitest runs it and `check_ac_coverage.py` sees it. `vite.config.ts` imports it | rewrite |
| `frontend/Dockerfile` | add `ARG RAILWAY_GIT_COMMIT_SHA`; remove `VITE_API_BASE_URL` and `VITE_API_KEY` (a key in the bundle breaks rule 9); add the /version `location` | `frontend/Dockerfile` |
| `frontend/railway.json` | new: Dockerfile builder, health check `/version` (key names checked against Railway's docs by the builder) | rewrite |
| `frontend/playwright.config.ts` | fill the port; smoke uses `SMOKE_BASE_URL` at 390 x 844 with touch | in repo |
| `frontend/e2e/setup/stack.setup.ts`, `e2e/journeys/hello.spec.ts` | rewritten and new: the frontend answers; pre-merge copies of AC8 and AC16 (T1) and AC9 (T2), tagged `@phone`, at least one test per shard | idea from the parked file |
| `frontend/e2e/smoke/smoke.spec.ts` | rewritten for hello; keeps the guard that stops any request that is not a GET | `frontend/e2e/smoke/smoke.spec.ts` |
| `scripts/smoke_live.py` | new, standard library: pure `classify` and `name_cause`, plus a GET-only poll loop | rewrite |
| `scripts/check_ac_coverage.py` and `scripts/tests/test_check_ac_coverage.py` | T1: the default test roots gain `scripts/tests`, with no exemption for any file. `test_check_ac_coverage.py` builds its made-up IDs at run time (for example `f"S{n}-AC1"` from a variable), so no literal S003 or S004 ID appears. Without that, the scan would fail, because no spec 003 or 004 exists. A new unit test proves that `scripts/tests` is scanned. `ci.yml` needs no change: line 50 uses the defaults | in repo |
| `scripts/pr_links.py` | new, required in T4: reads `Spec:`, `rev N` and `Task:` from a PR body, the newest Revisions row and the ticked box. Its tests carry the AC7, AC13 and AC14 test names that `check_ac_coverage.py` needs; spec-checker applies it | rewrite |
| `backend/alembic/versions/0000_baseline.py` | new | rewrite |
| `.github/workflows/ci.yml`, `smoke.yml`, `.pre-commit-config.yaml`, `reuse-parts/README.md`, `docs/architecture.md` (sections 4, 10, 11) | edits below | in repo |
| `specs/001-bootstrap/evidence.md` | T4 creates the file. The AC2, AC4 and AC5 lines are added when Faiz has acted; AC11 and AC12 at `/verify` | new |

## CI: every FILL marker

| Where | Value |
|---|---|
| ci.yml:8 | the header sentence about FILL markers goes |
| ci.yml:37 and :433 | `mcr.microsoft.com/playwright:v<X>-noble`, where X is the exact `@playwright/test` version; a test checks all three agree |
| ci.yml:92 | keep `MACRO_DATA_PROVIDER: none` (`settings.py:333-334` accepts `live` or `none`). Add `RESEARCH_PROVIDER`, `FUNDAMENTALS_PROVIDER`, `ESEF_INDEX_PROVIDER`, `ANNOUNCEMENTS_PROVIDER`, `NEWSWEB_FILING_PROVIDER`, `LLM_FALLBACK_PROVIDER`, all `none` (each accepts `none`; `llm_fallback_provider`, `settings.py:84-86`, defaults to it) |
| ci.yml:186 | the same seven settings, `MACRO_DATA_PROVIDER: none` included |
| ci.yml:95 | "FILL: command." goes. The command already runs at `run:` lines 98 to 100; S401 writes the script |
| ci.yml:142, :211, :439 | `frontend` |
| ci.yml:168-172 | a real step: JS gzip at most 80 kB, number in the run summary |
| ci.yml:451 | the marker goes. `continue-on-error` stays, as D-038's exception |
| pre-commit:3 | the comment says the revs equal CI's gitleaks 8.30.1 and `ruff==0.16.8` in `backend/requirements-dev.txt` (both match today; a test checks them) |

Today hygiene, backend and secrets are green. Frontend, dependencies and e2e-report fail only because
`package-lock.json` is missing; migrations goes green through decision 7 and e2e through decision 8. `ci-passed` keeps
all eight jobs. Nightly is outside "CI passed". It may stay red ("no tests found") until S601; not checked here. Letting it pass with no
tests would hide lost tests later.

## Smoke (`smoke.yml`)

`permissions: contents: read`, with no `gh`, `git push` or POST. The steps:

1. Check out the code.
2. `python3 scripts/smoke_live.py wait` sends GET `/version` every 10 s. It stops at `head_commit.timestamp` plus
   5 minutes (job start plus 5 on manual and daily runs). It expects `${GITHUB_SHA::7}`.
3. Install Node, the packages and Chromium.
4. Run the Playwright `smoke` project.
5. When an earlier step failed, one step writes the cause to the run summary.

The cause is exactly one of AC15's four:
- silent (`no answer in 5 minutes`);
- `/version lacks commit def5678 (deploy failed or not finished)`, which also covers `unknown`;
- `hello missing`;
- `another page check failed: <test>`.

It only reports and is never a required check.

## Test plan

How each runner collects the tests: `scripts/tests` runs under `python3 -m unittest discover` (ci.yml:59), so every
test there is a method of a `unittest.TestCase` class named `test_s001_acN_...`, never a bare function. Backend pytest
holds no S001 test. Vitest collects only `frontend/src/**/*.test.ts(x)`. Playwright collects `e2e/journeys/` (pre-merge)
and `e2e/smoke/` (smoke project). The coverage script scans `backend/tests`, `frontend/src`, `frontend/e2e` and, from
T1, `scripts/tests`.

| AC | Level | Test name (file) | Task |
|---|---|---|---|
| S001-AC1 | unit | `test_s001_ac1_every_guard_hook_is_present_and_wired` (`scripts/tests/test_s001_gate.py`) | T4 |
| S001-AC2, AC4, AC5 | manual | `evidence.md` lines, by Faiz | when Faiz has acted |
| S001-AC11 | manual | `evidence.md` line, Faiz on his phone | `/verify` |
| S001-AC3 | unit | in `scripts/tests/test_ci_config.py`: `test_s001_ac3_no_fill_marker_in_ci_or_precommit`; `test_s001_ac3_no_job_switched_off` (no `if: false`; `continue-on-error` only in nightly visual; `ci-passed` needs all eight; exactly two file guards, keyed on `backend/app/main.py` and `scripts/check_fixtures.py`, each printing `::warning::`); `test_s001_ac3_pinned_versions_agree` | T1 |
| S001-AC6 | unit | `test_s001_ac6_missing_template_spec_or_task_is_named` (loads `.claude/hooks/check_pr.py` unchanged) | T4 |
| S001-AC7, AC13, AC14 | CI PR check and `spec-checker`; unit | `test_s001_ac7_...`, `test_s001_ac13_...`, `test_s001_ac14_...` (`scripts/tests/test_pr_links.py`) | T4 |
| S001-AC8 | Vitest, pre-merge, smoke | "S001-AC8 App renders hello"; "S001-AC8 hello over https at 390x844, no redirect, no outside fetch" | T1, T3 |
| S001-AC9 | Vitest, pre-merge, smoke | "S001-AC9 a full sha gives its first 7 characters", "... no or malformed sha gives unknown"; "S001-AC9 /version names the merge commit" | T2, T3 |
| S001-AC10 | unit contract | `test_s001_ac10_smoke_specs_abort_non_get`, `..._poller_sends_only_get`, `..._workflow_cannot_write` (`scripts/tests/test_smoke_read_only.py`) | T3 |
| S001-AC12 | manual | `truth-checker`'s evidence line | `/verify` |
| S001-AC15 | unit, smoke | `test_s001_ac15_each_of_four_causes`, `test_s001_ac15_one_cause_only` (`scripts/tests/test_smoke_live.py`) | T3 |
| S001-AC16 | pre-merge, smoke | "S001-AC16 title is Mr Market and lang is en" | T1, T3 |
| S001-AC17 | CI and unit | T1: the gitleaks job and `scan_bundle.py`, which passes with the Dockerfile's `VITE_API_KEY` lines still there: CI builds with `npm run build`, not the Dockerfile; the argument is unset, and Vite only inlines a `VITE_*` value that code reads, and the hello code reads none. T2: `test_s001_ac17_dockerfile_takes_no_key_argument` | T1, T2 |

## Task outline (for `tasks.md`; IDs written `S001-Tn`, which `check_pr.py` looks for)

| Task | What | Hours |
|---|---|---|
| S001-T1 | Make CI green and the page say hello: park the code; add the frontend (Vite 5, React 18, page, configs); rewrite `stack.setup.ts` and add `hello.spec.ts`; add the e2e guard and the baseline migration; widen the coverage roots; fill every FILL marker. This is the hello PR of AC3 and AC7 | about 7 (exception, below) |
| S001-T2 | Add the version address (the Vite plugin and its test), fix the Dockerfile (remove `VITE_API_KEY`, AC17's Dockerfile half), add the Railway config | 2.5 |
| S001-T3 | Smoke workflow, smoke spec, `smoke_live.py` and their tests | 3 |
| S001-T4 | Gate tests, `pr_links.py` (required) and its tests; creates `evidence.md` | 2 |

The order matters. `main` is red today, and nothing merges while "CI passed" is red (D-035). So T1 must turn every job
green on its own. That cannot be split further: without the frontend, frontend, dependencies and e2e stay red.
Without the baseline migration, migrations stays red. Without the moves, tsc and Vitest fail on the 3D code.

The FILL clean-up is small but rides in T1, because AC3 binds it to the hello PR. A separate clean-up task would need
AC3 to name another PR. T2 to T4 each stay green on their own.

The `VITE_API_KEY` lines (`frontend/Dockerfile:21,23`) stay on `main` between T1 and T2. They are already there, not
new, and nothing deploys before T2: Faiz creates the Railway service only after T2 merges.

T1 is estimated at about 7 h, above the 1-4 h rule (constitution section 4), because main is red and no smaller PR can
be green; Faiz accepted the exception on 2026-12-03 (D-049). Mechanical parts: the
parking moves and the FILL values (about 1 hour). Parts with debugging risk: the new frontend and its lockfile, the
Playwright rework and the CI loop. That loop runs only in CI, because this machine has no Postgres or Docker. If T1
passes 8 hours, stop and ask Faiz; do not stack a second PR on an unmerged branch.

## Reviewers this plan needs

`constitution-auditor` (decisions 7 and 8). `player-checker` (paths under `frontend/`). Not `economy-checker`: nothing
touches the economy. No compliance register change.

## Rollback

Revert the task PRs in reverse order. Redeploy the previous Railway build, or delete the service. Nothing is stored.

## Risks and open questions

- If Railway builds for more than 5 minutes, the smoke turns red falsely. If the first build takes over 4 minutes,
  revise the spec.
- If Railway does not pass `RAILWAY_GIT_COMMIT_SHA` to the build, /version says `unknown`. The smoke then names it.
- The new smoke arrives in T3, so earlier deploys stay "merged" until then. The old smoke may post one red run before.
- S301 inherits `publicDir: false` and the hosts named in the licence texts. S401 and S901 inherit the `web` service
  (S401 adds `/api` through `API_UPSTREAM`), the self-opening backend start, `0000_baseline` and `SMOKE_BASE_URL`.
- Faiz, by hand (names only): in Railway, create the `web` service from `frontend/` with `frontend/railway.json`. Add a
  public domain, keep auto-deploy on, turn "Wait for CI" off and set no watch paths. Set the GitHub variable
  `SMOKE_BASE_URL`. Check the region and backups (D-044). Switch on protection (S003) and paste its output. Look on his
  phone (AC11). No secret goes in the repo.

This plan is over 1,500 words because it lists every FILL marker and the order that keeps each PR green: AC3 binds the FILL clean-up to one PR, and main is red.
