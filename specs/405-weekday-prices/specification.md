# S405: Real prices each weekday

| | |
|---|---|
| Spec issue | #303 |
| Area | architecture, economy |
| Roadmap sprint | Sprint 4 |
| Written by | spec-writer |

## In plain words

Each weekday at 18:30 Oslo, the game stores the latest price of each company you own, dated by its market's trading day. A missing or old price puts Mr Market to sleep. No price move is shown.

## User stories

- **S405-US1.** As the owner, I want one price a weekday, fetched without me, so that I never check.
- **S405-US2.** As the owner, I want a failed or old price Asleep, so that nothing invented looks fresh.
- **S405-US3.** As the owner, I want no price move shown, so that nothing invites me to react.
- **S405-US4.** As a reviewer, I want the price source registered, so that rule 9 holds.

## Acceptance criteria

Owner currency: NOK (log 1). Price day: the Oslo run date. Trading date: the source's date for a price, the one stored.

### S405-AC1 (US1): the weekday price job

- **Given** the newest snapshot (S404) holds PIP (NOK) and DEMO-3 (USD); a fake source
- **When** the job runs on a weekday
- **Then** each company, by its S404-AC11 symbol, gets one price with currency, trading date, source and fetch time; one USD to NOK rate likewise; no other company is priced; a rerun adds nothing, keyed on (company, trading date) and (date, pair)
- Checked by: integration (fake source)

### S405-AC2 (US1): the job's day and time

- **Given** 18:30 Oslo on a January Monday, July Friday, Saturday, Sunday
- **When** run and price day are worked out
- **Then** January and July: run, price day is that Oslo date (UTC+1, UTC+2); weekend: no run, one log line
- Checked by: unit

### S405-AC3 (US2): a holiday keeps the real date

- **Given** an exchange holiday; the source gives the previous close
- **When** the job runs
- **Then** stored with its own trading date; if already stored, nothing added
- Checked by: integration (fake source)

### S405-AC4 (US2): source down or rate-limited

- **Given** the whole source call fails or is rate-limited (an outage)
- **When** the job runs
- **Then** nothing stored or copied forward; the log counts failures by error type, naming no company, ticker, price or rate; failure exit code. Past S501's 5-day limit: Asleep, "Price is 6 days old"
- Checked by: integration, unit (log capture)

### S405-AC5 (US2): a ticker the source does not know

- **Given** DEMO-2's symbol returns empty history, others return prices; or its symbol is unknown (S404-AC11)
- **When** the job runs
- **Then** an unknown ticker, not an outage: nothing stored or retried; Asleep, "No price yet", size unknown; logged as a count
- Checked by: integration

### S405-AC6 (US2): currency mismatch

- **Given** DEMO-1 in NOK in the file; the source answers in EUR
- **When** the job runs
- **Then** nothing stored for DEMO-1; it ages to Asleep (AC4); a mismatch counted
- Checked by: integration

### S405-AC7 (US2): no worth range yet

- **Given** PIP with a fresh price and no worth range
- **When** the world answer is read
- **Then** PIP is Masked, "No worth guess yet" (S501 row 1)
- Checked by: API

### S405-AC8 (US3): no price move anywhere

- **Given** two stored PIP prices on consecutive days
- **When** the world answer is read
- **Then** one price and date per tower; no earlier price, change, percent, arrow or up/down word
- Checked by: API (shape test), unit (words)

### S405-AC9 (US1): only the job calls outside

- **Given** any outside call fails the test
- **When** the world is read, a file uploaded; then the job runs in sample mode (S402)
- **Then** read and upload succeed; only the job calls out (S401-AC5's watcher); in sample mode it calls and stores nothing, one log line
- Checked by: API, integration

### S405-AC10 (US4): the price source is registered

- **Given** the first task PR adding the outside call (S405-T2)
- **When** the compliance register and data map are read
- **Then** the source row: Yahoo data via the existing provider, unlicensed, owner-only, replace before sharing (D-045); sees tickers and server address; no "decision pending"
- Checked by: look (constitution-auditor)

### S405-AC11 [manual] (US1, US2): the first real week

- **Given** the live app after S404-AC10
- **When** Faiz checks the town after a weekday run
- **Then** every tower Masked or Asleep with a reason; prices show trading dates; a line in `evidence.md`
- Who looks: Faiz at look-and-judge

### S405-AC12 (US2): the trading date, not the run date

- **Given** a run on Tuesday 2027-01-12, 18:30 Oslo, US markets open; the source gives DEMO-3's Monday close, PIP's Tuesday close
- **When** prices are stored
- **Then** DEMO-3 is dated 2027-01-11, PIP 2027-01-12
- Checked by: integration (fake source)

### S405-AC13 (US1): sizes across two currencies

- **Given** PIP priced in NOK, DEMO-3 in USD; the newest USD to NOK rate dated on or before today is 5, then 6, whole calendar days old; then none
- **When** the world answer is read
- **Then** 5 days: both sized from NOK values (S401 revised). 6 or none: DEMO-3's size unknown, "No exchange rate for USD", unpriced for its own size only; PIP keeps its size; the town-wide "too few prices" rule follows S401 as revised (plan defines it). S401's statement-currency check uses the price currency before conversion
- Checked by: API

### S405-AC14 (US1): one retry

- **Given** the 18:30 run ended in an outage (AC4); then a run that did not
- **When** 19:30 Oslo comes
- **Then** one more run, never a third; after a good run, none
- Checked by: unit

### S405-AC15 (US2): a plausible rate

- **Given** a NOK-per-USD rate of 10.9; in turn NaN, infinity, 0, -1, 0.9
- **When** the job runs
- **Then** 10.9 stored as the exact decimal shown, never float-rounded; the others refused, treated as missing (AC13), counted
- Checked by: unit

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no price yet) | S404-AC7 |
| Unknown, error, offline | AC4 to AC7, AC13, AC15 |
| Weekend, holiday | AC2, AC3; a gap over 5 days: stale, Asleep (AC4) |
| First and return visit | S404-AC7; AC11 |
| Phone, motion, screen reader | not applicable: no new screen |

## Constraints

- Rules 1, 2, 7, 8, 9; ET-3, ET-4, ET-7, ET-8, ET-10, ET-13.
- Needs S404, S401, S501. The job ends before S403's 21:00 UTC frame.
- S401 rev 3 lands in S405-T4: its two-currency criterion retired, a new one added (AC13). This PR changes no S401 file.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. Prices arrive quietly: no alert, badge, change or arrow (AC8). Owner's-mind PASS (competence 4, moat 3, margin of safety 4, incentives 5, inversion 4) |
| **Data check** | Stores prices and FX rates. Sends tickers to Yahoo data (D-045). No new library or vendor (AC10) |
| **Truth check** | Yes. Prices stored as fetched, never computed or copied; unknown is Asleep or Masked |
| **Name check** | No new names or art |

## Out of scope

- The upload (S404); worth ranges; price history, charts, intraday prices, a second source.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-18 | Owner currency? | Recommended: NOK | open: Faiz (spec PR) | AC1, AC13 |
| 2 | 2026-12-18 | Run time, with US markets open at 18:30? | Recommended: keep; a US price is the prior session's close | open: Faiz (spec PR) | AC2, AC12 |
| 3 | 2026-12-18 | Sizes across two currencies? | Recommended: convert with stored FX; no rate, size unknown | open: Faiz (spec PR) | AC13 |
| 4 | 2026-12-18 | Unknown ticker, rerun keys, retry? | One empty symbol: unknown; whole call fails: outage. Keys as AC1. Once at 19:30 | sources | AC1, AC4, AC5, AC14 |
| 5 | 2026-12-18 | Rate age and checks; register timing; long holiday? | S501's 5 days, own size only, finite, NOK per USD at least 1, currency checked before conversion; S405-T2; Asleep | plan gate | AC10, AC13, AC15, states |
| 6 | 2026-12-20 | One price currency (COIN town, USD-only)? | Shares are ratios: one currency, no rate; two or more, convert to NOK, no rate unpriced | main session, for Faiz | AC13 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-18 | First version, Clarify and plan-gate answers | Added AC1 to AC15 | the spec PR |
