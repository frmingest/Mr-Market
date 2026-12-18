# S405: Real prices each weekday

| | |
|---|---|
| Spec issue | #303 |
| Area | architecture, economy |
| Roadmap sprint | Sprint 4 |
| Written by | spec-writer |

## In plain words

Each weekday after the Oslo close, the game stores the closing price of each company you own. A missing or old price puts Mr Market to sleep. No price move is ever shown.

## User stories

- **S405-US1.** As the owner, I want one closing price a weekday, fetched without me, so that I never check.
- **S405-US2.** As the owner, I want a failed or old price shown as Asleep, so that nothing invented looks fresh.
- **S405-US3.** As the owner, I want no price move shown, so that nothing invites me to react.
- **S405-US4.** As a reviewer, I want the price source registered, so that rule 9 holds.

## Words used here

- **Owner currency:** the one currency FX rates convert into (question 1).
- **Price day:** the Oslo calendar date when the price job runs.

## Acceptance criteria

Tests use Pip's Lemonade (PIP) and DEMO-1 to DEMO-3 only (ET-13).

### S405-AC1 (US1): the weekday price job

- **Given** the newest snapshot (S404) holds PIP (NOK) and DEMO-3 (USD), and a fake price source
- **When** the job runs on a weekday
- **Then** each company gets one closing price stored with currency, the source's trading date, source name and fetch time; one USD to owner-currency rate is stored the same way; companies outside the newest snapshot are not priced; a rerun that day adds nothing
- Checked by: integration (fake source)

### S405-AC2 (US1): the job's day and time

- **Given** 18:30 Oslo on a January Monday, a July Friday, a Saturday and a Sunday
- **When** the price day and whether to run are worked out
- **Then** January and July: run, price day is that Oslo date (UTC+1 and UTC+2 both right); Saturday and Sunday: no run, one log line
- Checked by: unit

### S405-AC3 (US2): a holiday keeps the real date

- **Given** an exchange holiday, when the source returns the previous session's close
- **When** the job runs
- **Then** that price is stored with its own trading date, never the price day; if already stored, nothing is added
- Checked by: integration (fake source)

### S405-AC4 (US2): source down or rate-limited

- **Given** the fake source fails or rate-limits for DEMO-1, then for every ticker
- **When** the job runs
- **Then** no price is stored for a failed ticker, never a copy of an older one; stored prices stay unchanged; the log counts failures by error type, naming no company, ticker, price or rate; all failed: a failure exit code. Past S501's 5-day limit, DEMO-1's tower is Asleep, "Price is 6 days old"
- Checked by: integration, unit (log capture)

### S405-AC5 (US2): a ticker the source does not know

- **Given** DEMO-2 in the snapshot, unknown to the source
- **When** the job runs
- **Then** nothing is stored for it; its tower is Asleep, "No price yet", and size unknown; the log counts unknown tickers, naming none
- Checked by: integration

### S405-AC6 (US2): currency mismatch

- **Given** DEMO-1 listed in NOK in the file, and the source answers in EUR
- **When** the job runs
- **Then** no price is stored for DEMO-1; it stays Asleep or ages to Asleep (AC4); the log counts a currency mismatch
- Checked by: integration

### S405-AC7 (US2): no worth range yet

- **Given** PIP with a fresh price and no worth range
- **When** the world answer is read
- **Then** PIP is Masked, "No worth guess yet" (S501 row 1)
- Checked by: API

### S405-AC8 (US3): no price move anywhere

- **Given** two stored PIP prices on consecutive days
- **When** the world answer is read
- **Then** each tower carries one price with its date; no earlier price, change amount, change percent, arrow or up/down word appears
- Checked by: API (shape test), unit (words)

### S405-AC9 (US1): only the job calls outside

- **Given** an outside call fails the test
- **When** the world answer is read and a file is uploaded; then the job runs in sample mode (S402)
- **Then** read and upload succeed; only the job calls the source (S401-AC5's watcher extended). In sample mode the job calls and stores nothing, with one log line
- Checked by: API, integration

### S405-AC10 (US4): the price source is registered

- **Given** the spec PR's plan and the first task PR
- **When** the compliance register and data map are read
- **Then** the price source row names Yahoo data through the existing provider, unlicensed, owner-only, replace before sharing (D-045), and what it sees: tickers and the server's address; "decision pending" is gone
- Checked by: look (constitution-auditor)

### S405-AC11 [manual] (US1, US2): the first real week

- **Given** the live app after S404-AC10
- **When** Faiz checks the town after the next weekday's run
- **Then** every tower Masked or Asleep with a reason, none invented; each price shows its trading date; a line in `evidence.md`
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no price yet) | S404-AC7 |
| Unknown, error or offline | AC4 to AC7 |
| Weekend, holiday | AC2, AC3 |
| First and return visit | S404-AC7; AC11 |
| Phone, motion, screen reader | not applicable: no new screen or animation |

## Constraints

- Rules 1, 2, 7, 8, 9; ET-3, ET-4, ET-7, ET-8, ET-10, ET-13.
- Depends on S404: holdings must exist. Also needs S401 and S501.
- The job finishes before S403's 21:00 UTC frame. Size stays S401's rule; no new threshold.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. Prices arrive quietly once a weekday; no alert, badge, change or arrow (AC8). Owner's-mind test: PASS (competence 4, moat 3, margin of safety 4, incentives 5, inversion 4): a checker sees nothing new within a day |
| **Data check** | Stores closing prices and FX rates. Sends ticker symbols to the price source (Yahoo data, D-045, unlicensed). No new library or vendor; the register row changes (AC10) |
| **Truth check** | Yes. Prices are stored as fetched, never computed or copied forward (AC3, AC4); unknown is Asleep or Masked (AC5 to AC7) |
| **Name check** | No new names or art |

**Game page fields**

| Field | Answer |
|---|---|
| Visual verb + scene | Visit; towers wake or sleep by price age |
| Real fact shown visually | Whether a price is fresh |
| Identity score target | 1 (a background chore) |
| Main task, taps from cold load | None |
| Plain view | Each tower's price date in words |
| Key labels | "No price yet", "Price is 6 days old" |

## Out of scope

- The upload and snapshots (S404); worth ranges (next sprint's spec).
- Price history, charts, intraday prices, any second price source.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-18 | Owner currency? | NOK | recommended, Claude; Faiz to confirm in spec PR | AC1 |
| 2 | 2026-12-18 | When does the price job run? | Weekdays 18:30 Oslo, one retry 19:30 | recommended, Claude; Faiz to confirm in spec PR | AC2 |
| 3 | 2026-12-18 | S401 makes sizes unknown when prices have two currencies. Use the stored FX rates instead? | Yes, as an S401 revision in this spec PR, or a NOK and USD portfolio has no sizes | recommended, Claude; Faiz to confirm in spec PR | none yet |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-18 | First version, split from S404 before merge | Added AC1 to AC11 | the spec PR |
