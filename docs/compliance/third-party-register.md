# Third-party register (Mr Market)

Starting version, 2026-12-02. Update in the same PR that adds, changes or drops a vendor. Terms and regions were not checked by the author (no web access): each is UNKNOWN until Faiz reads it.

Role words: **processor** = handles data for us on our instructions; **controller** = decides on its own what to do with data; **none** = receives no personal or financial data.

## 1. Vendors in v1

| Vendor | What it sees | Role | Runs where | Terms the repo relies on | Status |
|---|---|---|---|---|---|
| Railway (host, Postgres) | everything stored: holdings, weights, values, cash, login hash, session token hashes, caller address hashes (24 h) | processor (if Faiz is controller) | UNKNOWN - owner: Faiz | none recorded in Aladdin | needs region, backup and data-processing terms check. S403 adds a second, scheduled service (`mr-market-jobs`, `railway.jobs.json`) from the same image: it is given `DATABASE_URL` only, so it can read all stored data, and sends nothing out. S405 adds a third, scheduled service (`mr-market-prices`, `railway.prices.json`) from the same image: it is given `DATABASE_URL` only, so it can read all stored data, and sends to Yahoo only what the row below lists. S407 adds a fourth, scheduled service (`mr-market-reports`, `railway.reports.json`) from the same image: it is given `DATABASE_URL` only, so it can read all stored data, and sends to Newsweb and Yahoo only what the rows below list. All three written, not set up in Railway |
| Yahoo Finance data via `yfinance` 1.7.0 (price source, D-045) | ticker symbols (Yahoo-style, e.g. `.OL`) and FX pairs (`USDNOK=X`), one request per symbol on each weekday run; and, through its search (S406), ISINs of held companies on Oslo and US markets that have no price symbol yet, one request each; from a press in the marketplace (S109), the words the owner typed in the search, and the symbol of a company he follows, one request each; and, on each weekend run (S503), the symbols of Oslo companies with a yearly report, one request each, for their share splits; the vendor also sees the server IP. It sees never quantity, cost, account or name, but the tickers and ISINs say which companies he holds, and the typed words and followed symbols which he studies. Search news unread | controller of its own data | UNKNOWN - owner: Faiz | unofficial and unlicensed: no agreement with Yahoo, terms of use not checked; owner-only prototype use (D-045); called only for the price job, the weekend job and a press of Find or Follow (`latest_closes` and, for splits, `get_split_history` in `backend/app/providers/yfinance_provider.py`; `search_listings` and `search_companies` in `yfinance_search.py`), never by a page load or upload | replace before sharing with anyone else (D-045) |
| Oslo Newsweb, the Oslo exchange's announcement site (yearly reports, S407) | issuer signs of held Oslo companies (the part of the price symbol before ".OL"), a date range and announcement numbers, on each weekend run; and the server address (IP). Nothing else: never quantity, cost, account or name, but the signs say which Oslo companies he holds | controller of its own data | UNKNOWN - owner: Faiz | an undocumented address of the public site (`api3.oslo.oslobors.no`), no agreement; terms of use not confirmed; owner-only use; called only by the weekend job (`backend/app/jobs/reports_weekly.py`, `backend/app/providers/newsweb_filing_provider.py`), never by a page load or upload; two seconds between requests | Faiz reads the terms before the first live run; ask again before sharing with anyone else |
| GitHub | source code, issues | processor | UNKNOWN - owner: Faiz | repo stays private | no real data ever in git |
| openapi-typescript 7.13.0 (npm, dev only) | nothing: reads `contract/openapi.json` on the developer machine and in CI, writes `frontend/src/api/types.gen.ts`; makes no network call, ships no bytes to the browser | none | developer machine and CI | MIT licence, read in `node_modules/openapi-typescript/LICENSE` and package.json on 2026-12-09. Its dependency closure in `frontend/package-lock.json` is 31 packages (17 of them new to the tree): MIT 25, ISC 3, Apache-2.0 1, Python-2.0 1, MIT-or-CC0 1. Read from the lockfile licence fields; CI's licence job runs with `--production`, so dev packages are covered by this check only. `npm audit --omit=dev` finds 0 | licence checked by the Compliance and Security Officer review (constitution-auditor) on 2026-12-09: passes, no exception needed; re-check when the pin changes |

## 1a. Software on the owner's own computer (the Genie, S408)

Not vendors: nothing here receives data for anyone else. We bundle and ship neither; Faiz installs them himself. Written, not set up on his computer.

| Software | What it sees | Role | Runs where | Terms the repo relies on | Status |
|---|---|---|---|---|---|
| Ollama (model runner) | the Genie's fixed question, the answer's shape and the numbered facts from public yearly reports, as `data-map.md` section 3 lists them | none | Faiz's own computer, loopback only | MIT, confirmed in its LICENSE at github.com/ollama/ollama on 2026-12-27 | licence checked. The helper `tools/genie_helper.py` refuses another address, a cloud model and a model Ollama marks as remote. Ollama's own update checks and logs: not checked |
| Qwen3 (model `qwen3:14b`) | the same text, inside Ollama | none | Faiz's own computer | Apache-2.0: the README of github.com/QwenLM/Qwen3 says "All our open-weight models are licensed under Apache 2.0", read on 2026-12-27 | licence checked. The licence file inside the Ollama download of the model: not checked. Another model set in `GENIE_OLLAMA_MODEL` needs its own row |

## 2. Vendors dropped from Aladdin (do not bring back without a spec)

| Vendor | What it saw in Aladdin | Aladdin path | Why dropped |
|---|---|---|---|
| Google AI Studio (Gemini) | prompts with evidence text from documents and holdings; research prompts with ticker and sector | `backend/app/providers/google_ai_studio_provider.py`, `gemini_research_provider.py` | no LLM in v1 |
| Mistral | prompts with evidence text | `backend/app/providers/mistral_provider.py` | no LLM in v1 |
| Tavily | search queries (off by default) | `backend/app/providers/tavily_research_provider.py` | no LLM in v1 |
| Object storage (S3 compatible, R2 or Supabase aliases) | original uploaded financial documents | `backend/app/providers/object_storage_s3.py` | no documents in v1 |
| Google Fonts | visitor IP and browser details on every page load | `frontend/index.html:9-13` | replaced by self-hosted fonts |
| FRED, Norges Bank, SSB | series ids; the FRED key sits in a URL parameter | `backend/app/providers/fred_risk_free_rate_provider.py`, `macro_data_providers.py` | macro pages left behind |
| SEC EDGAR, ESEF index, Gold API, Xtrackers and LGIM holdings | public lookups (not read in detail: not checked) | `backend/app/providers/` | not needed by the game |
| Supabase (retired 2026-10-14, per `CLAUDE.md`) | was the database host | n/a | already gone |

Ollama as Aladdin used it (a local model worker, `backend/app/providers/ollama_provider.py`) is not brought back. Mr Market's use of Ollama is in section 1a.

## 3. Rules for adding a vendor

1. A spec says why. A cheaper way with no vendor is tried first.
2. Fill a row here: what it sees, role, region, the terms link, date read, who read them.
3. Update `data-map.md` section 3.
4. Anything that sees holdings, weights or values needs Faiz's decision, in writing, in the PR.
5. Free tiers of LLM services may use inputs to improve the vendor's products. This is a general risk, not checked for any vendor here. Never send real holdings to a free tier.
6. Secrets by variable name only; never in this file.

## 4. Enterprise copy

Not applicable to this app. If someone copies this kit into an employer's repo, none of the vendors above is approved there by default. The controller, approved processors and data residency change. See `COMPLIANCE-CONCERNS.md` in Aladdin for shape only.
