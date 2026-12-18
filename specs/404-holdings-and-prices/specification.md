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

- **S404-US1.** As the owner, I want to upload my broker's holdings file, so that the towers are my real companies.
- **S404-US2.** As the owner, I want only company and quantity kept, so that little real data is stored.
- **S404-US3.** As the owner, I want a tower with no price shown as Asleep, so that nothing invented looks fresh.
- **S404-US4.** As a reviewer, I want logs without holdings, so that rule 9 holds.

## Words used here

- **Holdings file:** the broker's export of current holdings, one row per holding (format: question 1).
- **Snapshot:** one upload's list of positions. The world reads the newest only.

## Acceptance criteria

Tests use Pip's Lemonade (PIP) and DEMO-1 to DEMO-3 only (ET-13).

### S404-AC1 (US1): an upload becomes towers

- **Given** a signed-in owner (S901) and a valid file: PIP 40, DEMO-1 12.5, DEMO-2 3
- **When** it is uploaded
- **Then** one new snapshot is stored with three positions (company, quantity), the file's hash and the upload time; the answer says "3 holdings read"; S401's world answer has three towers
- Checked by: API

### S404-AC2 (US2): quantity only, the file never kept

- **Given** AC1's upload
- **When** stored rows, logs and the server's disk are read
- **Then** a position holds company and quantity only: no cost, value, account number, acquired date or note; the file and its text are nowhere, only its hash
- Checked by: API (shape test, log capture, temp-dir check)

### S404-AC3 (US1): a bad file stores nothing

- **Given** in turn: an empty file; a different broker's layout; a required column missing; a quantity that is not a number; a negative quantity; over 1 MB; over 500 rows
- **When** it is uploaded
- **Then** the whole file is refused; the previous snapshot stays the newest; a plain line names the problem and its row number, never a cell's value
- Checked by: API

### S404-AC4 (US1): the same file twice

- **Given** the newest snapshot came from a file with hash H
- **When** a file with hash H is uploaded
- **Then** nothing is stored; the answer says "Same file as your last upload" with that upload's date
- Checked by: API

### S404-AC5 (US1): zero quantity

- **Given** a file with PIP 40 and DEMO-1 0
- **When** it is uploaded
- **Then** one position (PIP) is stored; the answer says "1 holding read, 1 row with zero skipped"
- Checked by: API

### S404-AC6 (US1): a holding sold off between uploads

- **Given** a snapshot with PIP and DEMO-1, then an upload with PIP only
- **When** the world answer is read
- **Then** one tower, PIP; DEMO-1's company and any stored prices remain but draw nothing
- Checked by: API

### S404-AC7 (US3): first upload, before any price

- **Given** AC1's snapshot and no stored price
- **When** the world answer is read
- **Then** every tower is Asleep, "No price yet", and size unknown with a reason; no zero, no default
- Checked by: API

### S404-AC8 (US2): closed when signed out; off in sample mode

- **Given** no session; then sample mode on (S402)
- **When** a file is uploaded
- **Then** signed out: 401, nothing stored, S901's route walk lists the upload closed. Sample mode: the answer says "Uploads are off in sample mode", nothing stored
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

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no upload yet) | S401-AC8 |
| Unknown data | AC7 |
| Error or offline | AC3 |
| Duplicate upload, sold-off holding, zero quantity | AC4, AC6, AC5 |
| First visit and return visit | AC7; AC10 |
| Phone, portrait | the upload works at 390 x 844 (plan names the e2e) |
| Reduced motion | not applicable: no animation |
| Screen reader | upload answers are plain text lines |

## Constraints

- Rules 1, 2, 5 (file text is data), 7, 8, 9; ET-3, ET-4, ET-7, ET-8, ET-10, ET-13.
- Value and size stay S401's rule; this spec adds no threshold.
- Needs S901 (login), S401 (world answer), S501 (moods).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. Uploading earns nothing; no alert, badge or reward. Owner's-mind test: PASS (competence 4, moat 3, margin of safety 4, incentives 5, inversion 4): it shows what he owns, and nothing invites a trade |
| **Data check** | Stores companies, quantities, the file hash and upload time. Sends nothing outside. No new library or vendor |
| **Truth check** | Yes. Quantities are stored as read; a tower with no price is Asleep, never a zero or default (AC7) |
| **Name check** | No new names or art |

**Game page fields**

| Field | Answer |
|---|---|
| Visual verb + scene | Upload, then see the town grow its towers |
| Real fact shown visually | Which companies he owns |
| Identity score target | 1 (an owner chore, not a place) |
| Main task, taps from cold load | Upload: 2 taps after sign-in |
| Plain view | The upload answer lists counts in words |
| Key labels | "Upload your holdings file", "3 holdings read" |

## Out of scope

- Prices, FX rates and the price job (S405).
- Worth ranges and their guard (next sprint's spec); filed statements and walls' facts.
- Splits, cash balances, more than one account.
- Deleting uploads by hand.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-18 | Which broker's file format? | Nordnet's holdings CSV, since Faiz is in Oslo | recommended, Claude; Faiz to confirm in spec PR | AC1, AC3 |
| 2 | 2026-12-18 | Does a re-upload replace the whole snapshot? | Yes; a holding missing from the new file is gone from the town | recommended, Claude; Faiz to confirm in spec PR | AC6 |
| 3 | 2026-12-18 | Keep older snapshots? | Keep their date and hash only; delete their positions | recommended, Claude; Faiz to confirm in spec PR | AC2, AC6 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-18 | First version; prices split out to S405 before merge | Added AC1 to AC10 | the spec PR |
