# S901 plan: Owner login, closed by default

| | |
|---|---|
| Spec | `specs/901-owner-login/specification.md`, rev 1 (with S001 rev 2) |
| Spec issue | #29 |

## In plain words

Without a session, the server shows only the login screen. Your passphrase opens the world.
One Railway service serves pages and server, so the closed list lives in one place. Proposed: your merge of this spec PR decides it.
The hash is Python's built-in scrypt: no new library. Sessions and failures survive redeploys.

You act three times: add one CI secret; try the switch-over on a Railway test environment; repoint Railway right after its merge.

Biggest risk: anyone can trigger the 20-try global lock; recovery is a new hash.

Undo: revert S901-T8, point Railway back at `frontend/`, `alembic downgrade -1`.

## Decisions

| # | Decision | Options weighed | Why | Rule |
|---|---|---|---|---|
| 1 | S901 creates `backend/app/main.py` (`create_app(settings, clock)`), `TimingMiddleware` without `Timing-Allow-Origin`; S401-T5 adds its router | S401 first | S401-T5 waits on S901 | 8 |
| 2 | **Proposed.** One service: FastAPI serves the Vite build, `/version`, pages and `/api`. Root `Dockerfile` (Node build, Python runtime) and `railway.json` replace the frontend and backend ones. Replaces S001 plan decision 1 | nginx plus api | Headers and open list in one place pytest walks | 9 |
| 3 | Server picks the page: a session gets `index.html` (world shell), else `login.html` (200, `no-store`, `Vary: Cookie`) | SPA asks `/api/auth/me` | S001-AC18: only its files and `/version` | 2, 9 |
| 4 | Table `owner_sessions` (id, `token_hash`, `passphrase_tag`, `created_at`, `last_used_at`). Token `secrets.token_urlsafe(32)`, stored as HMAC-SHA256 (`SESSION_SECRET`). Cookie `__Host-mm_session`: HttpOnly, Secure, SameSite=Strict, Path=/, no Domain, Max-Age 30 days. Lookup rejects a row with another tag. `last_used_at` written at most once a minute | Signed cookie | AC6 sign-out; AC11 | 9 |
| 5 | Stdlib `hashlib.scrypt`, `scrypt$n$r$p$salt$hash`, `maxmem` 160 MiB. Production floor: n at least 2^17, r=8, p 1 to 4 (p adds time), salt 16 bytes. Runs in a threadpool; always hashes, even when empty; constant-time compare. Only production startup enforces it | argon2-cffi (new library), bcrypt | Slow and salted, no dependency | 7, 9 |
| 6 | Failures in table `login_failures` (`at`, `caller_hash` = HMAC of the address, `passphrase_tag`), pruned after 24 h. A process lock serialises logins: one hash at a time. The 429 check returns before hashing; a 429 is not counted | Memory | Every merge redeploys (D-051) | 9 |
| 7 | `passphrase_tag` = 16 hex of HMAC(`SESSION_SECRET`, `OWNER_PASSPHRASE_HASH`); rows with another tag do not count. Recovery (AC11): new hash in Railway, redeploy | A reset command | Clears counts and sessions at once | 9 |
| 8 | Caller = `X-Forwarded-For` entry `TRUSTED_PROXY_HOPS` from the right (default 1, Railway's edge). Missing or short: the peer, one shared bucket (fails closed). IPv6 by /64 | uvicorn proxy headers | Left entries are forgeable | 9 |
| 9 | One ASGI `SessionGate`, before routing, sorts open, page or guarded (`auth/open_routes.py`). Guarded, no session: 401 `{"detail":"Sign in first"}`, `no-store`, never 404 or 304 | Router dependency | A dependency never runs for unknown paths | 9 |
| 10 | Page: GET or HEAD outside `/api` whose `Accept` names `text/html`; `*/*` or none is not a page (401). Static: a normalised path to an existing file inside `dist/assets/`; escapes are guarded. `/assets/` chunks and world words stay public: no owner data | `index.html` for all | AC2: unknown non-pages get 401 | 9 |
| 11 | Headers in one middleware, `web/headers.py`; no CORS. The 500 handler sets them and `no-store` itself: `ServerErrorMiddleware` is outermost | Per route | One place, one test | 9 |
| 12 | `APP_ENV`: only exactly `test` or `development` turns production off; anything else, even unset, is production. Production refuses `SAMPLE_MODE=true` (S402 may revise) | Default `development` | Fails closed | 9 |
| 13 | Own 422 and 500 handlers echo and log no input; login parses its own body (S901-T5) | Defaults | FastAPI's 422 echoes input | 9 |
| 14 | S901-T1 defines `SAMPLE_MODE` (default off); S402 adds the sample town behind it | Wait for S402 | AC7 | |

Proposed `specs/decisions.md` rows: 2, 5, 12.

**AC9 headers:** `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'`; `X-Content-Type-Options: nosniff`; `Referrer-Policy: no-referrer`; `Strict-Transport-Security: max-age=31536000`; `Cross-Origin-Opener-Policy: same-origin`; `Cross-Origin-Resource-Policy: same-origin`; `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Never `Access-Control-*`. `login.html` has no inline `<style>` or `style` attribute.

**AC4 minimums, production only:** `SESSION_SECRET` at least 32 characters, no placeholder (list in S901-T1); `OWNER_PASSPHRASE_HASH` parses at decision 5's floor; `TEST_OWNER_PASSPHRASE` unset; `SAMPLE_MODE` not true.

## Data

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `owner_sessions` | new | token hash, times | one; downgrade drops both; test up, down, up with rows in both |
| `login_failures` | new, 24 h | keyed address hash | same |

## API contracts

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `POST /api/auth/login` | JSON `passphrase` | 204, sets the cookie | 401 "That did not work"; 429, `Retry-After`, `retry_after_seconds` | open |
| `POST /api/auth/logout` | cookie | 204, row deleted, cookie cleared | 401 | session |
| `GET /api/auth/me` | cookie | 204 | 401 | session |
| `GET /health`; `GET /ready` | none | `{"status":"ok"}`; `/ready` 503 `"not ready"` (database, migration head), never error text | | open |
| `GET /version` | none | as S001-AC9 | | open |
| `/api/docs`, `/api/openapi.json` | | | 401 | session |

Settings, in a new `backend/app/config/auth_settings.py`: `APP_ENV`, `SESSION_SECRET`, `OWNER_PASSPHRASE_HASH`, `TEST_OWNER_PASSPHRASE`, `SAMPLE_MODE`, `SESSION_MAX_AGE_HOURS` (720), `SESSION_IDLE_HOURS` (168), `LOGIN_LIMIT_PER_CALLER` (5), `LOGIN_LIMIT_ALL` (20), `LOGIN_WINDOW_MINUTES` (15), `TRUSTED_PROXY_HOPS` (1), `FRONTEND_DIST_DIR`. Removed from `settings.py`: `app_auth_token`, `cors_allowed_origins`, `environment`.

## Logic and files

No Aladdin source: new files are "rewrite"; `backend/app/timing.py` is reused. New files stay under 200 lines. Exception: `config/settings.py` is already 449 lines; S901 adds nothing and removes three fields (rule 8).

| File | What |
|---|---|
| `backend/app/auth/`: `passphrase.py`, `make_hash.py`, `startup_check.py`, `session_rules.py`, `login_rules.py`, `caller.py`, `open_routes.py` | pure; tests in `backend/tests/unit/` |
| `auth/store.py`, `auth/gate.py`, `api/auth.py`, `api/health.py`, `web/pages.py`, `web/headers.py`, `models/owner_auth.py`, `main.py` | database, middleware, routes |
| `frontend/login.html`, `src/login/` (pure `loginFlow.ts`), `src/data/words/login.ts`, `src/api/auth.ts`, world-shell sign-out | React, no 3D |
| `Dockerfile`, `railway.json` (health `/ready`), `docker/backend-entrypoint.sh` | one image |
| `scripts/scan_bundle.py` (S901-T9), S001 renames (S901-T8) | see tasks |
| `.github/workflows/ci.yml`, Faiz clicks | S901-T4 pre-merge e2e server step; S901-T8 version comments name the root `Dockerfile`; S901-T9 secret to the scan step |
| `docs/architecture.md` (nginx lines change with decision 2), `docs/compliance/data-map.md`, `docs/compliance/third-party-register.md` (Railway row adds session token and caller hashes), `recovery.md` | docs |
| `specs/001-bootstrap/plan.md` | decision 1 marked replaced, in this spec PR |

## Frontend and 3D

No 3D: draw calls and phone tier unchanged. Login adds about 3 kB gzip (estimate) within 80 kB.

## Dependencies

- First: none. No new library. S402's write guard excepts login and logout.
- Faiz sets CI secret `E2E_OWNER_PASSPHRASE` once; server setting `TEST_OWNER_PASSPHRASE` comes from it.
- Railway: S901-T8 lists the steps; AC11 reuses its test environment.
- S901-T4 edits only the pre-merge e2e job, not `nightly`. S601 adds a `nightly-server` job reusing its server-start commands; whichever lands second rebases.
- Cross-spec waits: `tasks.md`.

## Test plan

API: TestClient on `https://testserver`, SQLite, fake clock, low-cost hash, sessions from `backend/tests/auth_helpers.py` (S401 reuses it).

| AC | Level | Test name |
|---|---|---|
| S901-AC1 | API; e2e | `test_s901_ac1_host_cookie`, `..._wrong_empty_same_401`; "S901-AC1 sign in, double tap, offline" |
| S901-AC2 | API | `test_s901_ac2_route_walk`, `..._unknown_401_never_304`, `..._accept_star_401`, `..._static_escapes`, `..._ready_no_error_text` |
| S901-AC3 | e2e; live | "S901-AC3 signed out at 390x844"; live via S001-AC18 |
| S901-AC4 | unit | `test_s901_ac4_bad_setting_exits_naming_it`, `..._app_env_exact` |
| S901-AC5 | API, unit; Vitest | `test_s901_ac5_caller_limit`, `..._global_never_resets`, `..._429_not_counted_no_hash`, `..._caller_fallback_ipv6`; "S901-AC5 retry time in minutes, no countdown" |
| S901-AC6 | unit, API; e2e | `test_s901_ac6_cap_idle_edges`, `..._signout_deletes_row`, `..._old_tag`; "S901-AC6 ends mid-use" |
| S901-AC7 | API | `test_s901_ac7_test_passphrase_needs_sample_mode` |
| S901-AC8 | CI; unit | one `test_s901_ac8_*` per search, `..._absent_value_prints_skipped` |
| S901-AC9 | API; e2e | `test_s901_ac9_headers_200_401_404_405_422_500`, `..._no_cors`; "S901-AC9 other origin refused" |
| S901-AC10 | API | `test_s901_ac10_no_secret_in_logs_rows_errors` |
| S901-AC11 | manual | Faiz follows `recovery.md`, records it in `evidence.md` |
| S001-AC18, AC19 | smoke; unit | renamed in S901-T8 |

## Reviewers

`constitution-auditor` (rules 7 to 9); `player-checker` (`frontend/`). No `economy-checker`: no numbers.

## Risks

- Railway's forwarded header is unchecked: a wrong hop count misnames callers; the global limit holds.
- Redeploy overlap lets a few extra tries past.
- Railway memory (a login peaks near 130 MiB) unchecked.
- Chromium must accept `__Host-` on `http://localhost` (CI, not run here); else S901-T4 drops it in test mode.
- Until S401-T5, AC1's next request is `/api/auth/me`.
- Live smoke is red from the S901-T8 merge until Faiz repoints Railway, right after.
