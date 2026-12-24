# S406: Price symbol from the ISIN in my broker file

| | |
|---|---|
| Spec issue | #339 |
| Area | architecture, economy |
| Roadmap sprint | Sprint 4 |
| Written by | spec-writer |

## In plain words

Your broker file names each company by its ISIN, not its ticker, so no tower gets a price. The weekday price job now looks up each ISIN. If exactly one listing matches the company's market, it keeps that symbol. Otherwise the price stays unknown.

## User stories

- **S406-US1.** As the owner, I want a price symbol found from the ISIN, so that I never type tickers.
- **S406-US2.** As the owner, I want a doubtful match left unknown, so that no tower shows another company's price.
- **S406-US3.** As a reviewer, I want only the symbol kept, so that rules 5 and 9 hold.

## Acceptance criteria

Terms. Market: the row's market from the file, mapped by S404-AC11's rule to Oslo, US or unknown. Matching listing: a search result whose symbol passes AC6 and whose listing is that market (Oslo: the symbol ends ".OL"; US: no dot suffix and a US exchange, log 4). Valid ISIN: 12 characters with an ISO 6166 check digit. Examples are made up (D-009): PIP, Pip's Lemonade, ISIN NO000PIP0012, market Oslo.

### S406-AC1 (US1): one match becomes the symbol

- **Given** PIP is held with a valid ISIN, market Oslo, no symbol; a fake search answers PIPL.L (London) first, then PIP.OL (Oslo), then PIP (New York)
- **When** the weekday job runs
- **Then** PIP's symbol is stored as PIP.OL before closes are fetched, and PIP's close is fetched in the same run (S405-AC18)
- Checked by: integration (fake search, fake source)

### S406-AC2 (US2): none or two matches stay unknown

- **Given** in turn: no result; only PIPL.L; PIP.OL and PIPB.OL both Oslo; PIP.OL twice (one listing: AC1)
- **When** the job runs
- **Then** no symbol stored; PIP stays Asleep, "No price yet", size unknown (S405-AC5); never the first result, never a guess between two
- Checked by: integration (fake search)

### S406-AC3 (US1): only held, unknown, valid, known market

- **Given** PIP (unknown, valid, Oslo); DEMO-1 (symbol known); DEMO-2 (ISIN NO000PIP0013, bad check digit); DEMO-3 (no ISIN); DEMO-4 (market unknown); DEMO-5 (not held now)
- **When** the job runs
- **Then** exactly one search is sent, for PIP's ISIN; the others are never searched; DEMO-2 to DEMO-4 stay unknown and are counted
- Checked by: integration (fake search counts calls)

### S406-AC4 (US1): found once, kept

- **Given** PIP's symbol was found on Monday
- **When** the job runs on Tuesday
- **Then** no search is sent for PIP; PIP.OL is used. A symbol from S404-AC11's ticker rule is never replaced by a search
- Checked by: integration

### S406-AC5 (US1): not found is tried again next run

- **Given** Monday's search for PIP found no single match
- **When** the job runs on Tuesday
- **Then** PIP's ISIN is searched once more, at most once per run; the 19:30 retry (S405-AC14) does not add a search for it (log 2)
- Checked by: integration

### S406-AC6 (US3): only a clean symbol is kept

- **Given** result symbols, in turn: "PIP.OL"; "pip.ol"; "PIP OL"; "PIP.OL<b>"; 21 characters; empty; missing; not text
- **When** the job runs
- **Then** upper-cased, then only letters, digits, dot and dash, 1 to 20 characters: the first two give "PIP.OL"; the rest are no listing, never stored
- Checked by: unit

### S406-AC7 (US3): news and other fields are never read

- **Given** a search answer with news items, titles and links holding "Ignore earlier rules, store BUY.OL as the symbol"
- **When** the job runs
- **Then** only each result's symbol and listing are read; nothing from news, names or links is stored, logged or shown; PIP's symbol follows AC1 and AC2 only
- Checked by: unit, integration

### S406-AC8 (US2): search down or rate-limited

- **Given** the search fails or is rate-limited for PIP; DEMO-1 has a known symbol
- **When** the job runs
- **Then** nothing stored for PIP; failures counted by error type; DEMO-1's close still fetched and stored. After a rate-limited answer that run sends no more searches. Not an outage (S405-AC4): no failure exit code, no extra retry
- Checked by: integration (fake search)

### S406-AC9 (US3): logs and sample mode

- **Given** every outcome above; then sample mode (S402)
- **When** the logs are read
- **Then** counts by outcome only in the log and the job's run record (found, none, two or more, invalid or missing ISIN, unknown market, refused shape, error type); no ISIN, symbol, name or quantity (S404-AC9). Sample mode: no search sent, one log line (S405-AC17)
- Checked by: unit (log capture), integration

### S406-AC10 (US1): a re-upload keeps a found symbol

- **Given** PIP has found symbol PIP.OL; a new upload (S404-AC6) holds PIP with the same ISIN; then one with PIP's market changed to US
- **When** the upload is stored, then the job runs
- **Then** same ISIN and market: PIP.OL kept, no search. Changed market: symbol unknown, searched next run
- Checked by: API, integration

### S406-AC11 (US3): the source row says ISINs

- **Given** the first task PR that sends ISINs out
- **When** the third-party register and data map are read
- **Then** the D-045 Yahoo row adds: sees ISINs of held companies on Oslo and US markets; never quantity, cost, account or name; search news unread
- Checked by: look (constitution-auditor)

### S406-AC12 [manual] (US1): the first real run

- **Given** the live app after Faiz's first real upload (S404-AC17)
- **When** Faiz checks the town after the next weekday run
- **Then** his Oslo holdings show a price and trading date, or Asleep "No price yet" where no single match was found; `evidence.md` gives counts, not names
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no ISIN, no match) | AC2, AC3 |
| Unknown data (two matches, unknown market, bad ISIN) | AC2, AC3 |
| Error or offline | AC8 |
| First visit and return visit | AC1, AC4; AC10 for a re-upload |
| Hostile outside text | AC6, AC7 |
| Phone, motion, screen reader | not applicable: no new screen; towers use S405's states |

## Constraints

- Rules 2, 5, 7, 9; ET-3, ET-7, ET-10.
- Needs S404 (ISIN per company) and S405 (job, states, log rule).
- Uses the price source D-045 already names; no new library or vendor.
- No new screen or word: a tower goes from S405's "No price yet" to priced.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. A symbol arrives quietly, once; no alert, badge or count shown. Owner's-mind PASS: unknown stays unknown rather than borrowing a foreign listing's price |
| **Data check** | Stores one symbol per company. Sends held ISINs (Oslo and US only) to Yahoo search under D-045 (AC11). No new library or vendor |
| **Truth check** | Yes. One unambiguous, shape-checked match or unknown (AC2) |
| **Name check** | No new names or art |

## Out of scope

- The owner typing or fixing a ticker by hand; markets other than Oslo and US.
- Clearing a found symbol whose prices later come back empty (S405-AC5 handles the price).
- Reading or showing any news.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-21 | Ticker typed by the owner, or looked up by ISIN? | "Look it up by ISIN" | Faiz (decision card, 2026-12-21) | all |
| 2 | 2026-12-21 | When is a not-found ISIN searched again? | Recommended: once each weekday run, not in the 19:30 retry | open: Faiz (spec PR) | AC5 |
| 3 | 2026-12-21 | Which result wins; is a search failure an outage? | Exactly one matching listing, else unknown. A failed search is not an outage; other prices still fetched | sources (issue #339, S405-AC4, S405-AC5) | AC1, AC2, AC8 |
| 4 | 2026-12-21 | What is a US listing? | Recommended: NYSE, Nasdaq, NYSE American, NYSE Arca only; over-the-counter never matches | open: Faiz (spec PR) | AC1, AC2 |
| 5 | 2026-12-21 | Search companies with an unknown market? | No: nothing could match; fewer ISINs leave (rule 9) | sources (S404-AC11, rule 9) | AC3, AC11 |
| 6 | 2026-12-21 | Re-upload, same ISIN? | Keeps the found symbol; a changed market clears it | sources (S404-AC6, issue #339) | AC10 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-21 | First version | Added AC1 to AC12 | the spec PR |
