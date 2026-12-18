# S405: Real prices each weekday

| | |
|---|---|
| Spec issue | #303 |
| Area | architecture, economy |
| Roadmap sprint | Sprint 4 |
| Written by | spec-writer |

## In plain words

Each weekday at 18:30 Oslo, the game stores the latest price of each company you own, dated by its market's trading day. A missing or old price puts Mr Market to sleep. No price move is ever shown.

## User stories

- **S405-US1.** As the owner, I want one price a weekday, fetched without me, so that I never check.
- **S405-US2.** As the owner, I want a failed or old price Asleep, so that nothing invented looks fresh.
- **S405-US3.** As the owner, I want no price move shown, so that nothing invites me to react.
- **S405-US4.** As a reviewer, I want the price source registered, so that rule 9 holds.

## Words used here

- **Owner currency:** NOK, the one currency FX converts into (log 1).
- **Price day:** the Oslo date the job runs. **Trading date:** the date the source gives a price; the one stored.

## Acceptance criteria

### S405-AC1 (US1): the weekday price job

- **Given** the newest snapshot (S404) holds PIP (NOK) and DEMO-3 (USD), and a fake source
- **When** the job runs on a weekday
- **Then** each company, by its S404-AC11 symbol, gets one price with currency, trading date, source and fetch time; one USD to NOK rate is stored the same way, keyed by date and pair; companies outside the snapshot are not priced; a rerun adds nothing, exactly on (company, trading date) and (date, pair)
- Checked by: integration (fake source)

### S405-AC2 (US1): the job's day and time

- **Given** 18:30 Oslo on a January Monday, a July Friday, a Saturday and a Sunday
- **When** whether to run, and the price day, are worked out
- **Then** January and July: run, price day is that Oslo date (UTC+1 and UTC+2); weekend: no run, one log line
- Checked by: unit

### S405-AC3 (US2): a holiday keeps the real date

- **Given** an exchange holiday; the source returns the previous session's close
- **When** the job runs
- **Then** it is stored with its own trading date; if already stored, nothing is added
- Checked by: integration (fake source)

### S405-AC4 (US2): source down or rate-limited

- **Given** the whole source call fails or is rate-limited (an outage)
- **When** the job runs
- **Then** no price is stored, never a copy of an older one; stored prices are unchanged; the log counts failures by error type, naming no company, ticker, price or rate; a failure exit code. Past S501's 5-day limit, a tower is Asleep, "Price is 6 days old"
- Checked by: integration, unit (log capture)

### S405-AC5 (US2): a ticker the source does not know

- **Given** DEMO-2's symbol returns empty history while others in the batch return prices; or its symbol is unknown (S404-AC11)
- **When** the job runs
- **Then** an unknown ticker, not an outage: nothing stored or retried; Asleep, "No price yet", size unknown; logged as a count, naming none
- Checked by: integration

### S405-AC6 (US2): currency mismatch

- **Given** DEMO-1 in NOK in the file; the source answers in EUR
- **When** the job runs
- **Then** no price is stored for DEMO-1; it stays or ages to Asleep (AC4); the log counts a mismatch
- Checked by: integration

### S405-AC7 (US2): no worth range yet

- **Given** PIP with a fresh price and no worth range
- **When** the world answer is read
- **Then** PIP is Masked, "No worth guess yet" (S501 row 1)
- Checked by: API

### S405-AC8 (US3): no price move anywhere

- **Given** two stored PIP prices on consecutive days
- **When** the world answer is read
- **Then** each tower carries one price and date; no earlier price, change, percent, arrow or up/down word
- Checked by: API (shape test), unit (words)

### S405-AC9 (US1): only the job calls outside

- **Given** an outside call fails the test
- **When** the world answer is read, a file uploaded; then the job runs in sample mode (S402)
- **Then** read and upload succeed; only the job calls the source (S401-AC5's watcher). Sample mode: the job calls and stores nothing, one log line
- Checked by: API, integration

### S405-AC10 (US4): the price source is registered

- **Given** the plan and the first task PR
- **When** the compliance register and data map are read
- **Then** the source row names Yahoo data via the existing provider, unlicensed, owner-only, replace before sharing (D-045); it sees tickers and the server's address; "decision pending" is gone
- Checked by: look (constitution-auditor)

### S405-AC11 [manual] (US1, US2): the first real week

- **Given** the live app after S404-AC10
- **When** Faiz checks the town after a weekday run
- **Then** every tower Masked or Asleep with a reason, none invented; each price shows its trading date; a line in `evidence.md`
- Who looks: Faiz at look-and-judge

### S405-AC12 (US2): the trading date, not the run date

- **Given** a run on Tuesday 2027-01-12 at 18:30 Oslo, US markets still open; the source gives DEMO-3's Monday close and PIP's Tuesday close
- **When** prices are stored
- **Then** DEMO-3 is dated 2027-01-11, PIP 2027-01-12; not the price day
- Checked by: integration (fake source)

### S405-AC13 (US1): sizes across two currencies

- **Given** PIP priced in NOK, DEMO-3 in USD; then no stored USD to NOK rate
- **When** the world answer is read
- **Then** both sized from values converted to NOK by the stored rate (S401 revised); no rate: DEMO-3's size unknown with a reason
- Checked by: API

### S405-AC14 (US1): one retry

- **Given** the 18:30 run ended in an outage (AC4); then a run that did not
- **When** 19:30 Oslo comes
- **Then** the job runs once more, never a third time; after a good run, none
- Checked by: unit

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no price yet) | S404-AC7 |
| Unknown, error, offline | AC4 to AC7, AC13 |
| Weekend, holiday | AC2, AC3 |
| First and return visit | S404-AC7; AC11 |
| Phone, motion, screen reader | not applicable: no new screen |

## Constraints

- Rules 1, 2, 7, 8, 9; ET-3, ET-4, ET-7, ET-8, ET-10, ET-13.
- Needs S404, S401, S501. The job finishes before S403's 21:00 UTC frame.
- S401 is revised in this spec PR at plan time: its two-currency-unknown criterion retired, a new one added (AC13).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. Prices arrive quietly once a weekday; no alert, badge, change or arrow (AC8). Owner's-mind test: PASS (competence 4, moat 3, margin of safety 4, incentives 5, inversion 4): a checker sees nothing new within a day |
| **Data check** | Stores prices and FX rates. Sends ticker symbols to Yahoo data (D-045, unlicensed). No new library or vendor; the register row changes (AC10) |
| **Truth check** | Yes. Prices stored as fetched, never computed or copied forward; unknown is Asleep or Masked |
| **Name check** | No new names or art |

## Out of scope

- The upload (S404); worth ranges (next sprint).
- Price history, charts, intraday prices, a second source.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-18 | Owner currency? | Recommended: NOK | open: Faiz (spec PR) | AC1, AC13 |
| 2 | 2026-12-18 | Run time, with US markets open at 18:30? | Recommended: keep; a US price is the prior session's close | open: Faiz (spec PR) | AC2, AC12 |
| 3 | 2026-12-18 | Sizes across two currencies? | Recommended: convert with stored FX; no rate, size unknown | open: Faiz (spec PR) | AC13 |
| 4 | 2026-12-18 | Unknown ticker or outage? | Empty for one symbol: unknown; whole call fails: outage | sources | AC4, AC5 |
| 5 | 2026-12-18 | Rerun keys? | Fetch time on prices; FX by date and pair | sources | AC1 |
| 6 | 2026-12-18 | Retry? | Once at 19:30, after an outage | sources | AC14 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-18 | First version, with Clarify answers | Added AC1 to AC14 | the spec PR |
