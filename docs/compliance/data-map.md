# Data map (Mr Market)

Starting version, 2026-12-02. Update this file in the same PR that adds or changes a stored field or a data flow.
Owner of the data and of this file: Faiz. Not legal advice.

## 1. Rules

- Controller: Faiz, for his own private use. If anyone else ever uses the app, stop and get a real legal answer (GDPR Art. 2(2)(c) household exemption no longer holds).
- No real holdings, amounts or documents in git, tests, fixtures, screenshots or docs. Use made-up data (Pip's Lemonade).
- No uploaded documents in v1. The one language model is the Genie's (S408), on the owner's own computer (`ai-use-record.md`).

## 2. What is stored

| Field | Table | Class | Needed by the game | Keep in v1 | Retention |
|---|---|---|---|---|---|
| market value | computed, not stored as a column unless a spec says so | financial | yes (size of buildings) | derived from quantity and price | n/a |
| quantity (shares held) | `positions` | financial | yes: the backend multiplies it by today's price to get the value (Rule 1: arithmetic in code). Settled with the Architect's table list, round 2 | yes | until deleted |
| cost basis, acquired date, position notes | none | financial, private | no. Gain or loss invites trading talk and the game shows none | **not stored in v1.** A spec must name the need first | n/a |
| cash per account | `accounts` | financial | yes (if a cash room exists) | yes | until deleted |
| account name (a label chosen by the owner) | `accounts` | personal | UNKNOWN - owner: Faiz | optional | until deleted |
| account number | none | identifier | no | **never stored** | n/a |
| the owner's why: two lines in his own words, the day and time, and that day's wall (word, reason, source, date, rule version); no price, mood, size, worth or quantity (S104) | `whys` | private opinion | yes (the look back, S108); the need D-043 asks for, see D-068 | yes; owner-only, never logged or sent out, plain text at rest | until deleted; a copy and a full delete will cover it (S905, kind `mine`) |
| which page of the Book of Wisdom opened, and the day (S108) | `book_pages` | personal (what the owner has learned) | yes (a page opens once, on every device) | yes; owner-only | until deleted; a copy and a full delete will cover it (S905, kind `mine`) |
| his look backs: which seal, which of three answers, the day and the rule version (S108) | `look_backs` | private opinion | yes (a look back is asked for once) | yes; owner-only, never logged or sent out | until deleted; a copy and a full delete will cover it (S905, kind `mine`) |
| followed company: which company, and when the follow began; no quantity, no reason (S109) | `followed` | personal (what he studies) | yes (the marketplace's stalls) | yes; owner-only, never logged | until he stops following, or deletes everything (S905, kind `mine`); the company and its stored prices stay after a stop. `yfinance` also keeps the symbol and its time zone in a cache file on the server's disk; neither act clears it (how long it lives there: UNKNOWN - owner: Faiz) |
| other notes, analysis or journal text | none | private opinion | no for v1 | no | n/a |
| uploaded documents and extracted text | none | financial documents | no | **not in v1** | n/a |
| the Genie's wishes and readings (S408): company id, times, state and fixed reason, the facts sent (public report figures), a fingerprint of them, the answer's lines that passed, how many were left out, the model and versions; no name, quantity or words of his | `genie_readings` (`JSON`) | public figures and AI text, personal (what Faiz owns, by company id) | yes (the Genie's panel) | yes; owner-only, never logged | until deleted; a copy and a full delete cover it (S905, kind `mine`) |
| owner login: passphrase hash | none: a setting (`OWNER_PASSPHRASE_HASH`, in Railway, not in the database) | credential | yes | yes | until Faiz changes it (`specs/901-owner-login/recovery.md`) |
| owner session: keyed hash of the cookie token, passphrase tag, created and last-used times | `owner_sessions` | credential | yes | yes | until sign-out, 30 days after sign-in, 7 days unused, or the passphrase hash or `SESSION_SECRET` changes (the row stays, but no longer works) |
| failed login: keyed hash of the caller address, time, passphrase tag | `login_failures` | personal (an address, hashed) | yes (the guessing limit) | yes | 24 hours, then removed at the next failed login |
| company: name, ticker, ISIN, exchange, price symbol, sector, instrument type, currency (ISIN, price symbol, instrument type NULL when unknown; S404-T1) | `companies` | financial, personal (what Faiz owns, or follows in the marketplace: S109) | yes | yes | until deleted |
| account label, cash and its currency (both NULL when unknown) | `accounts` | financial, personal | yes | yes, no account number | until deleted |
| position snapshot: account, time taken, hash of the import file | `position_snapshots` | financial | yes | yes, the hash only, never the file | until deleted |
| quantity held, per snapshot | `positions` (`Numeric`) | financial | yes | yes | until deleted |
| price point: value, currency, trading date, source, fetch time | `price_points` (`Numeric`) | public market data | yes | yes | UNKNOWN - owner: Faiz |
| exchange rate: date, pair (e.g. USD to NOK), rate, source, fetch time | `fx_rates` (`Numeric`) | public market data | yes | yes | UNKNOWN - owner: Faiz |
| job run: job, day, slot, start and end time, outcome, counts (numbers only; no ticker, name or price) | `job_runs` (`JSON`) | low | yes | yes | UNKNOWN - owner: Faiz |
| statement line (net debt, EBITDA, interest cover, no interest paid, equity, total assets, bank or insurer): value, currency, date, source; NULL means unknown | `financial_facts` (`Numeric`) | public filings | yes | yes | until deleted |
| yearly report read: company, announcement number and link, publication time, hash of the file, year end, currency, outcome, version of the reading rules, fetch time; no title, text or file | `filings` | public filings, personal (what Faiz owns, by company id) | yes | yes | UNKNOWN - owner: Faiz |
| what a report said, by year: line name, value, currency, printed precision, how it was found; only ever added to | `filing_lines` (`Numeric`) | public filings, personal (what Faiz owns, through its report) | yes (walls, worth ranges in S503, the returns record in S112, which adds profit before tax and income tax) | yes | UNKNOWN - owner: Faiz |
| worth range, one row a weekend run for each company that could be judged: low, middle, high and currency, or the reason for none; date, newest report year, split factor, source, rule version | `worth_ranges` (`Numeric`) | derived from public figures, personal (what Faiz owns, by company id) | yes | yes | UNKNOWN - owner: Faiz |
| nightly frame: day, shape and rule versions, built-at time, and per tower its id, mood, wall, statement date, returns record, thesis flag and analysis date (each known with source and date, or fog with a reason); no price, amount, name or ticker | `world_frames` (`JSON` payload) | derived, personal (what Faiz owns, by company id) | yes (S105 compares two nights) | yes | all kept until a thinning spec (S403 plan decision 8) |
| game state (rooms opened, settings) | `game_state` | low | yes | yes | until deleted |

Today's Aladdin tables for comparison (opened 2026-12-02): `backend/app/models/holding.py`, `portfolio.py`, `account.py` (has `account_number`), `document.py`, `llm_prompt_log.py` (30 days retention default, `backend/app/config/settings.py:71`).

S401-T4 (migration `0002`) adds the seven world tables above. No real rows are written outside tests; the gatherer (`backend/app/world/gather.py`) only reads, and makes no outside call. The earlier planned rows (`holdings`, `prices`) are replaced by `companies` and `price_points`. Weight % is not stored; the build derives it.

## 3. What leaves the app

| Flow | To | What | When | Needed |
|---|---|---|---|---|
| Price request | Yahoo Finance data via `yfinance` (unlicensed, owner-only, replace before sharing: D-045; see `third-party-register.md`) | ticker symbols and FX pairs; for the ISIN search (S406), ISINs of held companies on Oslo and US markets that have no price symbol yet; for the marketplace (S109), the words he types in the search and the symbol of a company he follows; for share splits (S503), symbols of Oslo companies with a yearly report. Never quantity, cost, account or name; search news unread. The vendor sees the server IP | once per weekday at 18:30 Oslo, with one retry at 19:30 after an outage, from the price job (S405, for held and followed companies; the ISIN search from S406-T4), once per weekend run for splits (S503), and once per press of Find or Follow (S109; at most 20 of each in ten minutes). Never on a page load, a keystroke or an upload. The price job is scheduled by the Railway cron service `mr-market-prices` (`railway.prices.json`), which is given `DATABASE_URL` only; written, not set up in Railway | yes |
| Yearly report request | Oslo Newsweb (undocumented address, owner-only, terms not confirmed; see `third-party-register.md`) | issuer signs of held Oslo companies, a date range and announcement numbers, nothing else. Never quantity, cost, account or name. The site sees the server IP | Saturday and Sunday at 06:00 UTC, from the weekend job only (S407). The job is scheduled by the Railway cron service `mr-market-reports` (`railway.reports.json`), which is given `DATABASE_URL` only; written, not set up in Railway | yes |
| The Genie's question (S408) | the helper on Faiz's own computer (`tools/genie_helper.py`), from the app over HTTPS | a fixed question, the answer's shape, numbered facts from public yearly reports and returns records, and a wish's id. No company name, sector, company id, quantity, cost, cash he holds, worth, price or why. Back to the app: the answer or a fixed failure code, the helper's state and the model's name. The helper's key goes in a header | only after a press, when the helper asks (every 30 seconds). Written, not deployed or set up | yes |
| The Genie's answer (S408) | Ollama on the same computer (loopback only) | the question, the shape and the facts, nothing else. Never a cloud or remote model | once a wish. The helper stores and prints none of it; what Ollama itself logs: not checked | yes |
| Page load | host of the frontend (Railway or self-hosted) | visitor IP, browser details | each visit | yes |
| Fonts | none (self-hosted) | nothing | n/a | n/a |
| Everything else | none | nothing | n/a | n/a |

Rule: a new flow out needs a row here, a row in `third-party-register.md`, and a spec.

## 4. Where it is stored

| Store | What | Region | Backup |
|---|---|---|---|
| Postgres on the host | all tables above | UNKNOWN - owner: Faiz (check Railway dashboard) | UNKNOWN - owner: Faiz |
| The owner's computer (S408) | Ollama and its model. The helper writes no file; its settings, the key among them, are environment variables there. What Ollama keeps or logs: not checked | owner's device | UNKNOWN - owner: Faiz |
| Browser local storage | UI settings only, no holdings. `mm.guide` (S201): the newcomer guide's finished step names and a skipped flag; never sent, kept until the browser clears it or "Delete everything" (S905) does. `mm.lastLook` (S105): the last day the yard loaded and the "What changed?" card's answer slot (0 to 2); its day is sent only as the `since` date of one read, kept until the browser clears it or "Delete everything" does | owner's device | n/a |
| Logs | no request bodies, no holdings, no tokens | host | UNKNOWN - owner: Faiz |
| Git | made-up name list and sample town file, no real data | the repository | n/a |

## 5. Owner rights, built in

Planned in S905; each act arrives with its own task. All three follow one list, `backend/app/records/my_data/kinds.py`, which gives every table a kind. A new table is named there in the PR that adds it, or the tests fail.

| Kind | Tables | Save a copy | Delete everything | Bring a copy back |
|---|---|---|---|---|
| `mine` | companies, accounts, snapshots, positions, prices, statement lines, worth ranges, yearly reports read and their lines, whys, Book pages, look backs, followed companies, the Genie's readings | in it | deleted | only when all are empty |
| `game` | exchange rates, job runs, nightly frames | in it | deleted | replaced by the copy's |
| `sign_in` | owner sessions, failed logins | left out, and the copy says so | stay, so the owner is not locked out | untouched |

- Delete needs `confirm=true`, and is never called against production by an agent unless Faiz asks in the conversation.
- A confirmed delete also clears the `mm.` marks in the browser it was done from. Other browsers keep theirs.
- The copy goes to the owner's own browser only. It is plain text, so where he keeps it is up to him.
- The host's own backups may keep deleted rows. How long: UNKNOWN - owner: Faiz (check Railway dashboard).
- Demo mode: made-up data only; refuses writes.

## 6. Open items

- Region and backup of the database: UNKNOWN - owner: Faiz.
- Quantity is stored, cost basis is not (default, see README open decision 2). Faiz may flip it.
- Price retention: UNKNOWN - owner: Faiz.

## 7. Architect table list check (round 2)

`template/docs/architecture.md` Holdings row lists `companies`, `accounts` (name and cash, no account number), `position_snapshots` (file hash, not the file) and `positions`. That matches this map. Asked of the Architect: `positions` holds quantity and no cost basis, acquired date or notes; the import file itself is never kept.
