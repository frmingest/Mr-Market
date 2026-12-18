# S404: My holdings as towers

| | |
|---|---|
| Spec issue | #302 |
| Area | architecture, economy |
| Roadmap sprint | Sprint 4 |
| Written by | spec-writer |

## In plain words

You upload your broker's holdings file, and the town grows one tower per company you own. The game keeps company and quantity only, never the file. Until a price arrives (S405), every tower is Asleep.

## User stories

- **S404-US1.** As the owner, I want to upload my broker's file, so that the towers are my companies.
- **S404-US2.** As the owner, I want only company and quantity kept, so that little is stored.
- **S404-US3.** As the owner, I want a tower with no price Asleep, so that nothing invented looks fresh.
- **S404-US4.** As a reviewer, I want logs without holdings, so that rule 9 holds.

## Words used here

- **Holdings file:** the broker's export, one row per holding. Layout: from Faiz's redacted sample, at plan time (log 1). Test files are made up (D-009).
- **Snapshot:** one upload's positions; the world reads the newest.

## Acceptance criteria

### S404-AC1 (US1): an upload becomes towers

- **Given** a signed-in owner (S901) and a valid file: PIP 40, DEMO-1 "12,5", DEMO-2 3
- **When** it is uploaded
- **Then** one snapshot with three positions (company, quantity; "12,5" is 12.5), the file's hash and upload time is stored; the answer: "3 holdings read"; S401's world answer has three towers
- Checked by: API

### S404-AC2 (US2): quantity only, the file never kept

- **Given** AC1's upload
- **When** stored rows, logs and the server's disk are read
- **Then** a position holds company and quantity only: no cost, value, account number, acquired date or note; the file and its text are nowhere, only its hash
- Checked by: API (shape test, log capture, temp-dir check)

### S404-AC3 (US1): a bad file stores nothing

- **Given** in turn: an empty file; another broker's layout; a required field missing; a quantity not a number, or negative; one ticker on two rows; all quantities zero; over 500 rows; over 1 MB
- **When** it is uploaded
- **Then** refused whole, nothing stored; the previous snapshot stays newest; one plain line names the problem and row (both rows for a repeated ticker), never a cell's value
- Checked by: API

### S404-AC4 (US1): the same file twice

- **Given** the newest snapshot's file hash (SHA-256 of the raw bytes) is H
- **When** a file with hash H is uploaded; then files A, B, A
- **Then** H: nothing stored; "Same file as your last upload" and that upload's date. A, B, A: three snapshots; only the newest is compared
- Checked by: API

### S404-AC5 (US1): zero quantity

- **Given** a file with PIP 40 and DEMO-1 0
- **When** it is uploaded
- **Then** one position (PIP) is stored; the answer says "1 holding read, 1 row with zero skipped"
- Checked by: API

### S404-AC6 (US1): a re-upload replaces the snapshot

- **Given** a snapshot with PIP and DEMO-1, then an upload with PIP only
- **When** the world answer and stored rows are read
- **Then** one tower, PIP; the older snapshot keeps its date and hash only; DEMO-1's company and prices remain but draw nothing
- Checked by: API

### S404-AC7 (US3): first upload, before any price

- **Given** AC1's snapshot and no stored price
- **When** the world answer is read
- **Then** every tower is Asleep, "No price yet", and size unknown with a reason; no zero, no default
- Checked by: API

### S404-AC8 (US2): closed when signed out; off in sample mode

- **Given** no session; then sample mode on (S402)
- **When** a file is uploaded
- **Then** signed out: 401, nothing stored, S901's route walk lists the upload closed. Sample mode: "Uploads are off in sample mode", nothing stored
- Checked by: API

### S404-AC9 (US4): logs hold no holdings

- **Given** every upload outcome above
- **When** the logs are read
- **Then** they hold counts, dates and outcomes only (a failure names the error type): no company name, ticker, quantity or hash
- Checked by: unit (log capture)

### S404-AC10 [manual] (US1, US3): the first upload

- **Given** the live app
- **When** Faiz uploads his file
- **Then** one tower per holding; every tower Asleep, "No price yet", none invented; a line in `evidence.md`
- Who looks: Faiz at look-and-judge

### S404-AC11 (US1): a row becomes a company

- **Given** a row with ticker or ISIN, name, currency, quantity, and exchange and instrument type if present
- **When** it is read
- **Then** the company keeps those fields; its price symbol follows one rule shared with the S405 job (Oslo: ticker plus ".OL"; US: ticker as is); an unknown market stores the symbol as unknown, so S405 marks its price unknown
- Checked by: unit

### S404-AC12 (US2): one account

- **Given** AC1's upload, with and without a cash line
- **When** stored rows are read
- **Then** one fixed account, "Broker", holds every position; its cash is the file's cash line, else unknown, never 0
- Checked by: API

### S404-AC13 (US1): where the upload is

- **Given** a signed-in owner in the yard, at 390 x 844
- **When** he looks for the upload
- **Then** "Upload your holdings file" is at most 2 taps away, in the owner session; hidden when signed out or in sample mode
- Checked by: e2e

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no upload yet) | S401-AC8 |
| Unknown data | AC7, AC11, AC12 |
| Error or offline | AC3 |
| Duplicate, sold off, zero | AC4, AC6, AC5 |
| First and return visit | AC7; AC10 |
| Phone, portrait | AC13 |
| Reduced motion | not applicable: no animation |
| Screen reader | answers are plain text |

## Constraints

- Rules 1, 2, 5 (file text is data), 7, 8, 9; ET-3, ET-4, ET-7, ET-8, ET-10, ET-13.
- Value and size stay S401's rule; no new threshold.
- Needs S901, S401, S501.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. Uploading earns nothing; no alert, badge or reward. Owner's-mind test: PASS (competence 4, moat 3, margin of safety 4, incentives 5, inversion 4): it shows what he owns; nothing invites a trade |
| **Data check** | Stores companies, quantities, cash if given, file hash, upload time. Sends nothing outside. No new library or vendor |
| **Truth check** | Yes. Quantities stored as read; no price means Asleep, never zero (AC7) |
| **Name check** | No new names or art |

**Game page fields**

| Field | Answer |
|---|---|
| Visual verb + scene | Upload; the town grows towers |
| Real fact shown visually | Which companies he owns |
| Identity score target | 1 (an owner chore) |
| Main task, taps from cold load | Upload: 2 taps from the yard |
| Plain view | Counts in words |
| Key labels | "Upload your holdings file", "3 holdings read" |

## Out of scope

- Prices, FX and the price job (S405).
- Worth ranges (next sprint); filed statements.
- Showing cash; splits; more than one account.
- Deleting uploads by hand.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-18 | Broker file format? | From his redacted sample, at plan time | open: Faiz (spec PR) | AC1, AC3, AC11 |
| 2 | 2026-12-18 | Re-upload replaces the whole snapshot? | Recommended: yes | open: Faiz (spec PR) | AC6 |
| 3 | 2026-12-18 | Keep older snapshots? | Recommended: date and hash only | open: Faiz (spec PR) | AC6 |
| 4 | 2026-12-18 | Row to company? | File fields; one symbol rule | sources | AC11 |
| 5 | 2026-12-18 | Account? | One "Broker"; cash or unknown | sources | AC12 |
| 6 | 2026-12-18 | Hash, edge files? | SHA-256 of raw bytes; see AC3, AC4 | sources | AC3, AC4 |
| 7 | 2026-12-18 | Upload place? | 2 taps from the yard | sources | AC13 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-18 | First version, with Clarify answers | Added AC1 to AC13 | the spec PR |
