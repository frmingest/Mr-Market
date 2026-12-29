# Mr Market: architecture

**Status: target design. Nothing here is built yet.** Each section names the spec that builds it. Update this file
in the same PR as any change to a service, table, job, route or deploy piece. Where it came from:
`starter-kits/mr-market/handbook/04-architecture/` in Aladdin (commit `aecf98a`).

## 1. In plain words

Mr Market is a 3D world about owning businesses. The world is one screen. Behind it sit three small services
and one database. A scheduled job brings in prices and filings. Plain code turns stored facts into one
"world state". The browser only draws that state. It never fetches outside data and never judges a number.

## 2. System diagram

```mermaid
flowchart LR
  subgraph PLAYER["Player"]
    B["Browser<br/>React + R3F world"]
  end

  subgraph RAILWAY["Railway, one region"]
    A["app<br/>FastAPI: serves the built game, /version and /api; migrates on start"]
    J["jobs (written, not set up in Railway yet)<br/>same image, one job per cron start"]
    P[("Postgres 16")]
  end

  subgraph OUTSIDE["Outside data"]
    YF["yfinance<br/>prices, FX, history"]
    NW["Oslo Newsweb<br/>ESEF reports"]
    FR["FRED<br/>risk-free rate"]
  end

  subgraph HOME["Owner's computer (S408)"]
    H["genie_helper.py"]
    OL["Ollama, qwen3:14b<br/>loopback only"]
  end

  B -- "HTTPS + session cookie" --> W
  W -- "/api over private network" --> A
  A --> P
  J --> P
  J --> YF & NW & FR
  H -- "HTTPS + helper key, calls out" --> A
  H -- "loopback" --> OL
  A -- "Find or Follow pressed" --> YF
```

Reads and uploads never call out. Only the jobs service does, and one press in the marketplace: Find or Follow (S109).

## 3. One world state

```mermaid
sequenceDiagram
  autonumber
  participant UI as World (browser)
  participant API as api
  participant SRC as WorldSource
  participant ENG as engine (pure code)
  participant DB as Postgres

  UI->>API: GET /api/world (cookie, optional If-None-Match)
  Note over API: session gate: 401 before any build, never 304
  API->>SRC: get_world_source picks the source once: real (sample only with SAMPLE_MODE, S402)
  SRC->>DB: gather stored facts (capped queries)
  SRC-->>API: WorldInputs
  API->>ENG: build_world(inputs, rule tables v1)
  ENG-->>API: WorldStateV1
  API-->>UI: 200 + ETag
  UI->>UI: map facts to looks, draw
```

- `WorldStateV1` (Pydantic, `schemas/world_v1.py`): versions used, `as_of`, `mode` (`real` or `sample`), towers
  (size, wall, moat, land, thesis flag, freshness, each with source and date), vault, standing, today's watch,
  places (open or later), notes for fog. Unknown is `null` with a reason, never a default.
- `world.gather()` reads the database. `world.build()` is pure and holds every rule. Both sources feed the same build.
- `GET /api/world` (`api/world.py`, S401-T5): 200 with `WorldStateV1` and `ETag` (`"w1-"` plus 32 hex of the body),
  `Cache-Control: private, no-cache`, `Vary: Cookie`; 304 with no body when `If-None-Match` lists the tag; 401 with no
  body and no tag when signed out (never 304). The route only reads: no outside call, no write to a world table.
- The gatherer runs a fixed handful of queries (held, companies, prices, statements, ranges), never one per company.
  A test measures the whole request and asserts at most 15 queries and 150 KB gzipped. A local SQLite run on
  2026-12-09 printed "7 queries, 2775 B gzip" for the 30-tower test town; Postgres is measured in CI only.
- Detail stays out of `/world`: tower detail, siege what-if, practice outcomes, records.
- Every write answers with the new world `version`. The client then asks `/world` once.
- Budgets: p95 300 ms server time, 15 queries at most, 150 KB gzipped for 30 towers. A test checks the query cap.

## 4. Repo layout

```
backend/
  app/
    main.py, timing.py     (TimingMiddleware: Server-Timing and X-DB-Queries headers only)
    api/        health, auth, world (S401-T5), records, desk (M2: brain)
    auth/       owner session
    world/      gather.py, build.py, sources.py (get_world_source seam), etag.py, siege.py, land.py, practice.py, fixtures/sample_town_v1.json
    engine/     pure maths: calculations, metrics, valuation/
    rules/      every threshold, one versioned package (world_rules_v1, valuation_v1, mood_v1, standing_v1, rewards_v1);
                export_contract.py writes contract/rules_v1.json
    records/    journal, tripwires, drills, watchlist, progress, imports/
    facts/      market/, filings/, rates/, catalogue/
    jobs/       run-due, one module per job
    brain/      M2: evidence packet, blind and reconciliation passes
    providers/  adapters behind interfaces
    models/  schemas/  config/
  alembic/versions/0001_initial.py
  prompts/      M2
  scripts/seed_sample.py, scripts/check_fixtures.py   (check_fixtures --check: fixture world vs demo mode)
  tests/unit, tests/integration, tests/contract (rules contract, world contract)
frontend/
  src/
    main.tsx, App.tsx      four routes
    world/                 the 3D (from Aladdin game3d/)
    plain/                 the same world state as HTML
    desk/                  owner chores
    api/client.ts, api/types.gen.ts
  e2e/
docker/   docker-compose.yml, backend-entrypoint.sh
specs/    constitution.md, NNN-name/specification.md, plan.md, tasks.md, evidence.md
docs/     architecture.md (this file)
```

`engine/` and `rules/` may not import `models/`, `api/` or `providers/`. A test checks this.

**Thresholds live in `rules/` only (Economy Lead, ruling E1).** `rules/export_contract.py` writes a JSON contract. A backend
test fails if the committed file is stale. The frontend and the practice yard read that file, and a frontend test checks
the values it uses against it. Every world output carries the rule versions it used. Numbering restarts at v1 with a
provenance line.

## 5. Data model (migration 0001)

```mermaid
erDiagram
  companies ||--o{ positions : "held as"
  accounts ||--o{ position_snapshots : has
  position_snapshots ||--o{ positions : lists
  companies ||--o{ filings : files
  filings ||--o{ financial_facts : yields
  companies ||--o{ price_points : priced
  companies ||--o{ journal_entries : "decided on"
  journal_entries ||--o{ forecasts : "frozen confidence"
  companies ||--o{ tripwires : watches
  companies ||--o| watchlist_items : "price tag"
```

| Group | Tables | Tier |
|---|---|---|
| Owner | `sessions`, `player_progress` | M0, M1 |
| World facts (S401-T4) | `companies`, `accounts`, `position_snapshots`, `positions`, `price_points`, `financial_facts`, `worth_ranges`: the seven `WORLD_TABLES`. `GET /api/world` only reads them; a test watcher fails any write that names one (S901's session bookkeeping is excluded) | M1 |
| Holdings | `companies` (ticker, ISIN, exchange, price symbol, name, sector, instrument type, currency; ISIN, price symbol and instrument type are NULL when unknown, S404-T1, migration 0004), `accounts` (name, cash and its currency, both NULL when unknown; no account number), `position_snapshots` (file hash, not the file), `positions` (**quantity only**: no cost basis, acquired date or notes; value is price times quantity, computed in code; settled with Compliance, round 2) | M1 |
| Facts | `price_points`, `fx_points`, `share_counts`, `splits`, `rate_points`, `filings` (source URL, hash), `financial_facts` | M1 |
| Records | `journal_entries`, `forecasts` (append-only), `tripwires`, `tripwire_checks`, `storm_drills`, `watchlist_items`, `catalogue_tickers` | M1 |
| Ops | `job_runs` | M0 |
| Later | `world_frames` (day, versions, payload) | later |
| M2 | `brain_runs`, `owner_notes`, `llm_usage`, `llm_prompt_log` (30-day retention) | M2 |

Money is `Numeric` and `Decimal`. Every schema change ships its Alembic migration in the same PR. CI runs
upgrade, downgrade one, upgrade, and checks for exactly one head.

## 6. API surface

All routes sit under `/api` behind the session, except `/health`.

| Route | Purpose | Tier |
|---|---|---|
| `GET /health` | Alive; no database | M0 |
| `GET /ready` | Database reachable; migration matches the code | M0 |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Owner session | M0 |
| `GET /world` | `WorldStateV1` | M0 sample, M1 real |
| `GET /world/practice` | Practice yard outcomes, built by the same engine | M0 |
| `GET /world/towers/{id}` | Land detail: wall inputs, value range, advisor lines, wires | M1 |
| `GET /world/siege?drop=&yardstick=` | Storm what-if | M1 |
| `GET /records` | Journal as a library | M1 |
| `GET /library`, `GET /library/{company_id}` | Which yearly reports are read, and one held company's figures (S110) | M1 |
| `GET /marks` | Each held tower's newest report day and its returns record (S112) | M1 |
| `POST /journal`, `PATCH /journal/{id}` | Write a why | M1 |
| `POST /drills` | Storm drill plan | M1 |
| `POST /tripwires`, `PATCH /tripwires/{id}`, `POST /tripwires/{id}/seen` | Watch "I'm wrong if" | M1 |
| `PUT /progress/{key}` | Player progress | M1 |
| `POST /desk/positions/import`, `PATCH /desk/accounts/{id}`, `POST /desk/filings/{company_id}/fetch`, `GET /desk/status` | Owner chores | M1 |
| `GET /catalogue`, `POST /watchlist`, `PATCH /watchlist/{id}` | Find shops | M1 late |
| `POST /brain/companies/{id}/queue`, `GET /brain/companies/{id}` | The Brain | M2 |
| `POST /genie/helper/next`, `POST /genie/helper/{id}` | The Genie helper's two, by its key, never a session (S408) | S408 |

A delete needs `confirm=true`. A test compares this table with the app's routes.

## 7. Real, sample and test

| Mode | Where | Data | Writes |
|---|---|---|---|
| Real | Production, owner session | Postgres | Allowed |
| Sample town | Any non-production server with `SAMPLE_MODE=true`; production already refuses to start with it (S901-AC4) | `world/fixtures/sample_town_v1.json`: made-up companies only, no real tickers | Every method but GET, HEAD and OPTIONS refused (403) except login and logout, by one guard before the routes (S402-T3) |
| Test stack | CI and local, `APP_ENV=test` | Throw-away Postgres seeded from the same fixture | Allowed (throw-away) |

The sample town is a different `WorldSource`, chosen only by `get_world_source` when `SAMPLE_MODE` is on (S402-T2). The real gather code never runs for it. Tests store the same 30 made-up
companies as rows and call the real source with sample mode off.

**One fixture world (QA Lead handoff).** `world/fixtures/sample_town_v1.json` is the only fixture. Demo mode serves it through
`SampleSource`; CI and the browser tests load it too. `python -m scripts.check_fixtures --check` builds the world from
the fixture and compares it with what demo mode serves, and checks the fixture has no real tickers. CI runs it.
Spec S401 holds the criteria.

## 8. Owner login

- One owner. A passphrase is checked against `OWNER_PASSPHRASE_HASH` in constant time.
- Success sets an HttpOnly, Secure, SameSite=Strict cookie. The `owner_sessions` table stores a keyed hash of the token (HMAC with `SESSION_SECRET`), never the token.
- One service serves the game and the api on one origin: FastAPI serves the built frontend, `/version` and `/api`. No nginx, no CORS, no key in the bundle (S901 plan decision 2).
- Login attempts are rate-limited. The `login_failures` table keeps a keyed hash of each caller address for 24 hours.
- Forgotten passphrase: `specs/901-owner-login/recovery.md`.
- With `APP_ENV=production` and no auth settings, the api refuses to start.
- One other door (S408-AC16): `POST /api/genie/helper/next` and `/api/genie/helper/{id}` take the helper's key in the header `X-Genie-Helper-Key`, never a session. The key opens nothing else. No `GENIE_HELPER_KEY`, or one under 32 characters: shut.

### The Genie's helper (S408)

`tools/genie_helper.py` runs on the owner's computer, not on Railway: one file, Python 3.10 or newer, standard library only.
It opens no port. Every 30 seconds it looks at Ollama (`/api/tags`) and tells the app `ready`, `no_ollama` or `no_model`.
Only `ready` gets a wish. It asks Ollama's `/api/chat`, says `busy` every 30 seconds meanwhile, and hands in the answer or
a fixed failure code. It gives up on Ollama after 25 minutes. It takes an https app address and a loopback Ollama address
only, follows no redirect and refuses cloud and remote models. Its settings are environment variables:
`GENIE_APP_URL`, `GENIE_HELPER_KEY`, and optionally `GENIE_OLLAMA_MODEL` and `GENIE_OLLAMA_URL`. Written, not set up.
Steps: `docs/genie-setup.md`.

## 9. Jobs

Each job is a command: `python -m app.jobs <name>`. A Railway cron service starts one job and the process exits
with the job's code. The service is built from the same image as the app. Its start command goes through
`docker/backend-entrypoint.sh`: `job <name>` runs the job and never migrates. Without `job`, the script migrates and
serves as before. Railway's cron runs in UTC.

| Service | Config file | Starts (UTC) | Command | State |
|---|---|---|---|---|
| `mr-market-jobs` | `railway.jobs.json` | `0,30 21 * * *` | `job world-frame` (S403) | Written; not set up in Railway. Steps: `docs/railway-nightly-job.md` |
| `mr-market-prices` | `railway.prices.json` | `30 16,17,18 * * *` | `job prices-daily` (S405) | Written; not set up in Railway. Steps: `docs/railway-prices-job.md` |
| `mr-market-reports` | `railway.reports.json` | `0 6 * * 6,0` | `job reports-weekly` (S407, S503) | Written; not set up in Railway. Steps: `docs/railway-reports-job.md` |

`world-frame` stores one row in `world_frames` per UTC date (21:00 to 21:59 UTC is Oslo's same date). A second start
that day stores nothing. It needs `DATABASE_URL` only, calls nothing outside, and writes no `job_runs` row.
`prices-daily` runs on the start that falls at 18:30 Oslo and retries at 19:30 only after an outage. The other
start, and every weekend start, exits 0 with one log line. The job works out Oslo time itself, so summer time needs
no change. It keeps its one retry in `job_runs` (S405 plan decision 3). It needs `DATABASE_URL` only and sends
ticker symbols and FX pairs to Yahoo.
`reports-weekly` runs once per UTC date, on Saturday and again on Sunday, and skips every report it has read. It then
works out worth ranges. It needs `DATABASE_URL` only. It sends issuer signs, a date range and announcement numbers to
Newsweb, and ticker symbols to Yahoo for share splits.

The `run-due` runner (every 15 minutes, with `job_runs` and an advisory lock) is not built. The other jobs are
targets:

| Job | When | What | Tier |
|---|---|---|---|
| `prices-daily` | Weekdays after the Oslo close | Prices for held and followed companies, FX for held ones (history and benchmarks later) | M1 |
| `reports-weekly` | Saturday and Sunday | New ESEF yearly reports from Newsweb for held companies; walls and worth ranges | M1 |
| `rates_daily` | Daily | Risk-free rate for the valuation | M1 |
| `tripwires_nightly` | Daily, after prices | Fire or clear tripwires; record the check | M1 |
| `catalogue_weekly` | Weekly | Oslo ticker list for the Market Quarter | M1 late |
| `world-frame` | Daily | Store one world frame | M1 |
| `brain_queue` | Every run | Process queued Brain runs within the daily budget | M2 |

## 10. Deploy and settings

| Service | Image | Start |
|---|---|---|
| app (game and api) | root `Dockerfile` (Node builds the game, Python runs it); `railway.json`, health `/ready` | `docker/backend-entrypoint.sh`: `alembic upgrade head`, then uvicorn |
| jobs (written, not set up in Railway yet) | root `Dockerfile` (same image); `railway.jobs.json`, `railway.prices.json` and `railway.reports.json`, one service each, cron, no health check | `docker/backend-entrypoint.sh job <name>`: `python -m app.jobs <name>` (never migrates) |
| Postgres 16 | Railway | Same region as api and jobs |

A merge to `main` deploys. Railway service settings live in the repo as config files (format not checked).

Environment variables, by name only. Values live in Railway or a local `.env`, never in git.

| Where | Names |
|---|---|
| app, jobs | `DATABASE_URL`, `APP_ENV`, `LOG_LEVEL`, `SESSION_SECRET`, `OWNER_PASSPHRASE_HASH`, `SESSION_MAX_AGE_HOURS`, `MARKET_DATA_PROVIDER`, `FILINGS_PROVIDER`, `FRED_API_KEY` |
| app, and the owner's computer (S408) | `GENIE_HELPER_KEY` (32 or more random characters, the same in both; unset shuts the helper's door) |
| the owner's computer only (S408) | `GENIE_APP_URL`, `GENIE_OLLAMA_MODEL` and `GENIE_OLLAMA_URL` (both optional); `OLLAMA_NO_CLOUD=1` is Ollama's own |
| M2 | `LLM_PROVIDER`, `LLM_FALLBACK_PROVIDER`, `GOOGLE_AI_STUDIO_API_KEY`, `MISTRAL_API_KEY`, `LLM_DAILY_CALL_BUDGET` |
| CI | `E2E_OWNER_PASSPHRASE` (secret), `SMOKE_BASE_URL` |

Rule-table versions are code constants, not settings. Aim for about 20 settings in all.

## 11. Observability

- `Server-Timing` and `X-DB-Queries` on every response (from Aladdin `backend/app/timing.py`).
- JSON logs with a request id. No secrets and no amounts in logs.
- `/health` for the platform. `/ready` for deploys and e2e. `/desk/status` shows job runs, data age and versions.
- A daily read-only smoke check: `/health`, `/ready`, the web root, and `/api/world` answering 401 without a session.

## 12. Frontend shell

| Route | What |
|---|---|
| `/` | The world. The only play screen. Deep links with `?place=` |
| `/plain` | The same world state as accessible HTML; the no-WebGL fallback |
| `/desk` | Owner chores: import, fetch filings, cash, sample town, job status |
| `/login` | Owner login |

One `useWorld()` hook loads `/api/world` and hands slices to places. Types come from `api/types.gen.ts`,
generated from the api's OpenAPI. CI fails when the file is stale.

## 13. Rules and where they are enforced

| Rule | Enforced by |
|---|---|
| 1. Every number and every judgement is backend code | `engine/`; frontend lint bans maths helpers in `world/`; contract tests |
| 2. Every fact has a source and date; unknown is fog | `WorldStateV1` fields; build tests for missing inputs. M2: cited evidence IDs checked |
| 3. Rule tables, prompts and LLM schemas are versioned files | `engine/tables/*_vN.py`, `prompts/`; frames and runs store versions |
| 4. The blind pass never sees the player's why | M2: `brain/blind_pass.py` takes no notes argument |
| 5. Outside text is data | Hardened XML parser; prompts frame evidence as data; text renders as text |
| Reads never fetch | `test_world_api.py` (S401-AC5): sockets blocked, no `app.providers` import on the world path, no world-table write, at most 15 queries, at most 150 KB gzipped |
| Closed by default | Startup check on auth settings; the session gate answers 401 (never 304) for `/api/world` signed out (S401-AC9) |

## 14. Build order

| Tier | Specs | Result |
|---|---|---|
| M0 | 001 skeleton, 002 world state and sample town | The 3D draws the sample town from `/world` |
| M1 | 003 records in, 004 facts jobs, 005 courtyard loop, 006 progress | The real fortress; moat shows fog |
| M2 | Brain spec | Moat from the LLM, equity path only, no Buy/Sell verdict |
| Later | Weather Tower, Mint, Ravens, Hourglass, risk clusters | One spec each |
