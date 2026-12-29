# S901 tasks: Owner login, closed by default

Spec: `specs/901-owner-login/specification.md`, rev 3. Plan: `specs/901-owner-login/plan.md`.

## Tasks

Each task writes its failing `S901-ACn` tests first, then the code. "Faiz clicks" marks a `ci.yml` edit (his approval); "Railway" marks Railway work he does.

- [x] S901-T1 Auth settings, passphrase hash and startup check (S901-AC4) · after: none · 3 h · #N
  - New `config/auth_settings.py`; remove `app_auth_token`, `cors_allowed_origins`, `environment` from `settings.py` and fix their readers.
  - Defines `SAMPLE_MODE` (default off); S402 adds the sample town behind it.
  - Placeholders refused: `change`, `example`, `placeholder`, `secret`, one repeated character. `APP_ENV` exact match only. Production refuses `SAMPLE_MODE=true`.
  - `make_hash` reads via `getpass`, refuses under 16 characters. Tests use a low-cost hash; the floor is checked only by the production startup check.
- [x] S901-T2 Session and failure tables, pure rules (S901-AC5, S901-AC6) · after: S901-T1 · 4 h · #36
  - `models/owner_auth.py`, one migration chained to the head at build time; up, down, up with rows in both tables.
  - Pure `session_rules.py` (the spec's four edge times, tag check), `login_rules.py` (window, 429 rows not counted), `caller.py` (hops, peer fallback, IPv6 /64).
  - `auth/store.py`; `backend/tests/auth_helpers.py` makes sessions in code.
- [x] S901-T3 App, gate, open list, 422 and 500 handlers (S901-AC13) · after: S901-T2 · 3 h · #37
  - `main.py` (`create_app(settings, clock)`, `TimingMiddleware`), `gate.py`, `open_routes.py`, `api/health.py`, own 422 and 500 handlers. `require_owner` reads the gate's result.
  - Route walk: unknown paths 401 never 404 or 304; `Accept: */*` is 401; `/ready` shows no error text.
- [x] S901-T4 Headers, pages, static files, CI e2e stack step (S901-AC13, S901-AC9) · after: S901-T3 · 4 h · #38 · Faiz clicks
  - `web/headers.py`, `web/pages.py`, static serving; a bare `login.html` Vite entry so the page choice is testable; S901-T6 fills it.
  - Static escape tests: `..`, `%2e%2e`, a symlink out, a directory. Header test: 200, 401, 404, 405, 422 and a forced 500.
  - `ci.yml`, pre-merge e2e job only (not `nightly`): uvicorn serves `dist` at `http://localhost:8000`; `APP_ENV=test`, `SAMPLE_MODE=true`, `TEST_OWNER_PASSPHRASE` set from the `E2E_OWNER_PASSPHRASE` secret, a per-run `SESSION_SECRET`, `LOGIN_LIMIT_PER_CALLER=50`, `LOGIN_LIMIT_ALL=200`; no `vite preview`, no CORS.
  - If Chromium refuses `__Host-` on `http://localhost`, drop the prefix in test mode only and say why in the PR.
  - Fork and Dependabot PRs get no secret: their e2e sign-in fails. Say so in the PR.
- [x] S901-T5 Login, logout and me API (S901-AC1, S901-AC5, S901-AC6, S901-AC7, S901-AC10) · after: S901-T4 · 4 h · #39
  - Body parsed by hand: anything but a 1 to 1,024 character `passphrase` is a counted failure.
  - Process lock; 429 check before any hashing; hash in a threadpool. Test passphrase only with `SAMPLE_MODE` on and production off.
  - AC10 test captures logs and stored rows for right, wrong and malformed tries.
- [x] S901-T6 Login screen and sign-out (S901-AC1, S901-AC5, S901-AC6) · after: S901-T5 · 4 h · #40
  - `login.html`, `src/login/`, pure `loginFlow.ts` with Vitest, `src/data/words/login.ts`, `src/api/auth.ts`, sign-out in the world shell.
  - Labelled field, `type=password`, `autocomplete=current-password`, hidden `username`; errors in `role=alert`; one submit in flight. No inline `<style>` or `style` attribute.
  - AC5 screen half: a 429 shows "about N minutes" from `retry_after_seconds`, no countdown (Vitest "S901-AC5 retry time in minutes, no countdown").
- [x] S901-T7 Playwright login scenarios (S901-AC1, S901-AC3, S901-AC6, S901-AC9) · after: S901-T6 · 3 h · #41
  - AC1 double tap and offline, AC3 signed out at 390 x 844, AC6 ends mid-use, AC9 another origin refused. Runs in CI only; not run here.
- [x] S901-T8 Switch-over to one service, and the S001 test renames (S001-AC18, S001-AC19, live half of S901-AC3) · after: S901-T7 · 3 h · #42 · Faiz clicks · Railway
  - Root `Dockerfile`, `railway.json` (health `/ready`), `docker/backend-entrypoint.sh`; delete `frontend/Dockerfile`, `frontend/railway.json`, `backend/Dockerfile`.
  - S001 renames: smoke `S001-AC8` titles become `S001-AC18`; `smoke_live.py` cause "hello missing" becomes "login screen missing"; `test_s001_ac15_*` become `test_s001_ac19_*`; `hello.spec.ts` becomes `login.spec.ts`; the hello Vitest in `App.test.tsx` goes; `test_s001_ac17_*` reads the root `Dockerfile`.
  - `ci.yml` version comments name the root `Dockerfile` (Faiz clicks).
  - Railway, before merge: Faiz deploys this branch to a Railway test environment as the new single service (Postgres `DATABASE_URL`, `SESSION_SECRET`, `OWNER_PASSPHRASE_HASH`) and the smoke passes there.
  - Railway, right after merge: Faiz repoints production (root, config path, Postgres, the two settings). The live smoke is red from merge until he repoints. Say so in the PR.
- [x] S901-T9 Bundle scan finds credentials (S901-AC8) · after: S901-T6 · 2 h · #43 · Faiz clicks
  - Scan every file in `dist`, any suffix: `login.html`, `version.json`, any `.map`. Sourcemaps stay off.
  - New searches: scrypt hash shape; a `VITE_` name (any case) with KEY, SECRET, TOKEN or PASS; each credential setting name; the `E2E_OWNER_PASSPHRASE` value, never printed, and "skipped" (never "pass") when absent. One unit test per search.
  - `ci.yml` passes the secret to the scan step.
- [x] S901-T10 Recovery steps and docs (S901-AC11, retired in rev 2) · after: S901-T8 · 2 h · #44 · Railway
  - `recovery.md`: new hash with `make_hash`, set it in Railway, redeploy; what to check.
  - `docs/architecture.md` nginx lines follow plan decision 2; `data-map.md`: owner login becomes a setting, two rows added; `third-party-register.md` Railway row adds session token and caller hashes.
  - Rev 2 retires the Railway run; see S901-AC12.
- [x] S901-T11 New hash lets the owner back in (S901-AC12) · after: S901-T10 · 1 h · engine-builder · #110
  - `backend/tests/api/test_s901_recovery.py`: two app instances on one database. On the first, sign in, then fail until 429 (the lockout case). The second, on a new hash, shows each Then part, one test each: new passphrase signs in, old fails like a wrong one, the older session gets 401, old-hash failures no longer count (no 429).
  - Expected to be test-only; if a part fails, the fix is in this task.

## Cross-spec

- S401-T5 waits on S901-T3 (`main.py`, the gate, `require_owner`) and S901-T2 (`backend/tests/auth_helpers.py`). S401-AC9 relies on S901-AC13.
- S601-T2 waits on S901-T8 (the S001 renames).
- S601-T8 (demo-stack sign-in) waits on S901-T1 (`SAMPLE_MODE`, settings), S901-T4 (e2e server step) and S901-T5 (login API).
- CI secret `E2E_OWNER_PASSPHRASE`, set once by Faiz; the server setting `TEST_OWNER_PASSPHRASE` is set from it.
- S901-T4 edits only the pre-merge e2e job. S601 adds a separate `nightly-server` job reusing the same server-start commands; whichever lands second rebases.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S901-AC1 | S901-T5, S901-T6, S901-T7 | API; unit; e2e |
| S901-AC13 | S901-T3, S901-T4 | API |
| S901-AC3 | S901-T7; live via S001-AC18 (S901-T8) | e2e; live smoke |
| S901-AC4 | S901-T1 | unit |
| S901-AC5 | S901-T2, S901-T5, S901-T6 | unit; API; Vitest (screen) |
| S901-AC6 | S901-T2, S901-T5, S901-T6, S901-T7 | unit; API; e2e |
| S901-AC7 | S901-T5 | API |
| S901-AC8 | S901-T9 | unit; CI |
| S901-AC9 | S901-T4, S901-T7 | API; e2e |
| S901-AC10 | S901-T5 | API |
| S901-AC11 | retired in rev 2 | none |
| S901-AC12 | S901-T11 | API |
| S001-AC18 | S901-T8 | smoke |
| S001-AC19 | S901-T8 | unit |

## Found while building

- #38: S901-T4 keeps `vite preview` on :4173 for the e2e tests until sign-in exists; otherwise every existing e2e test gets the sign-in page. S601-T8 removes the preview, `E2E_FRONTEND_URL` and the 4173 wait.
