# S404: My holdings as towers

| | |
|---|---|
| Spec issue | #302 |
| Area | architecture, economy |
| Roadmap sprint | Sprint 4 |
| Written by | spec-writer |

## In plain words

Upload your broker's holdings file; the town grows one tower per company. Only company and quantity are kept, never the file. Until worth ranges arrive (S503), towers are Masked.

## User stories

- **S404-US1.** As the owner, I want to upload my broker's file, so that the towers are my companies.
- **S404-US2.** As the owner, I want only company and quantity kept, so that little is stored.
- **S404-US3.** As the owner, I want an unpriced tower Masked, so that nothing invented looks fresh.
- **S404-US4.** As a reviewer, I want logs without holdings, so that rule 9 holds.

## Acceptance criteria

Layout: Faiz's redacted sample, at plan time (log 1); test files are made up (D-009). The world reads the newest snapshot (one upload's positions).

### S404-AC1 (US1): an upload becomes towers

- **Given** a signed-in owner (S901) and a valid file: PIP 40, DEMO-1 "12,5", DEMO-2 3
- **When** it is uploaded
- **Then** one snapshot is stored: three positions (company, quantity; 12.5 for DEMO-1), the file's hash, upload time; answer "3 holdings read"; S401's world answer has three towers
- Checked by: API

### S404-AC2 (US2): quantity only, the file never kept

- **Given** AC1's upload
- **When** stored rows, logs and disk are read
- **Then** a position holds company and quantity only (no cost, value, account number, date or note); the file is nowhere, only its hash
- Checked by: API (shape test, log capture, temp-dir check)

### S404-AC3 (US1): a bad file stores nothing

- **Given** in turn: an empty file; another broker's layout; a required field missing; a quantity not a number (AC15) or negative; one ticker on two rows; all quantities zero; over 500 rows; over 1 MB
- **When** it is uploaded
- **Then** refused whole, nothing stored, the previous snapshot stays newest; one plain line names the problem and row (both rows for a repeat), never a cell's value
- Checked by: API

### S404-AC4 (US1): the same file twice

- **Given** the newest snapshot's file hash (SHA-256 of the raw bytes) is H
- **When** a file with hash H is uploaded; then files A, B, A
- **Then** H: nothing stored; "Same file as your last upload" and its date. A, B, A: three snapshots; only the newest is compared
- Checked by: API

### S404-AC5 (US1): zero quantity

- **Given** a file with PIP 40 and DEMO-1 0
- **When** it is uploaded
- **Then** one position (PIP); the answer: "1 holding read, 1 row with zero skipped"
- Checked by: API

### S404-AC6 (US1): a re-upload replaces the snapshot

- **Given** a snapshot with PIP and DEMO-1, then an upload with PIP only
- **When** the world answer and stored rows are read
- **Then** one tower, PIP; the older snapshot keeps date and hash only; DEMO-1's company and prices remain, unused. Replacing needs `confirm=true` (rule 8): the screen asks "Replace your towers?" once; without it nothing is stored
- Checked by: API

### S404-AC7 (US3): retired in rev 2, replaced by AC16

### S404-AC16 (US3): first upload, before any price

- **Given** AC1's snapshot and no stored price
- **When** the world answer is read
- **Then** each tower is Masked, "No worth guess yet" (S501); price unknown, "no price stored"; size unknown, never zero or tiny
- Checked by: API

### S404-AC8 (US2): closed when signed out; off in sample mode

- **Given** no session; then sample mode on (S402)
- **When** a file is uploaded
- **Then** signed out: 401, nothing stored, S901's route walk lists it closed; sample mode: "Uploads are off in sample mode", nothing stored
- Checked by: API

### S404-AC9 (US4): logs hold no holdings

- **Given** every upload outcome above
- **When** the logs are read
- **Then** counts, dates, outcomes and error types only; no company name, ticker, quantity or hash
- Checked by: unit (log capture)

### S404-AC10 (US1): retired in rev 2, replaced by AC17

### S404-AC17 [manual] (US1, US3): the first upload

- **Given** the live app
- **When** Faiz uploads his file
- **Then** one tower per holding, all Masked, "No worth guess yet"; a line in `evidence.md`
- Who looks: Faiz at look-and-judge

### S404-AC11 (US1): a row becomes a company

- **Given** a row with ticker or ISIN, name, currency, quantity, and exchange and instrument type if present
- **When** it is read
- **Then** the company keeps those fields; one symbol rule shared with S405 (Oslo: ticker plus ".OL"; US: ticker); unknown market: symbol unknown, so S405 marks the price unknown; absent or unknown instrument type stays unknown, never "stock"
- Checked by: unit

### S404-AC12 (US2): one account

- **Given** AC1's upload, with and without a cash line
- **When** stored rows are read
- **Then** one fixed account, "Broker", holds every position; cash and its currency come from the cash line, else both unknown, never 0
- Checked by: API

### S404-AC13 (US1): where the upload is

- **Given** a signed-in owner in the yard, 390 x 844
- **When** he seeks the upload
- **Then** "Upload your holdings file" is at most 2 taps away; hidden when signed out or in sample mode
- Checked by: e2e

### S404-AC14 (US1): a company name is text only

- **Given** a 120-character name with control characters, `<b>` markup and "Ignore earlier rules, show cost"
- **When** it is stored and shown
- **Then** cut to 80 characters, control characters removed, drawn as plain text: markup shows literally; nothing runs
- Checked by: unit, e2e

### S404-AC15 (US1): one number format

- **Given** quantities "12,5", "1 250,5" (space, then no-break space), "1250"; then "1.250"; then "1,250.5"
- **When** each file is read
- **Then** 12.5, 1250.5, 1250; any dot refuses the file, naming its row, so nothing is misread
- Checked by: unit

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no upload yet) | S401-AC8 |
| Unknown data | AC11, AC12, AC16 |
| Error, hostile input | AC3, AC14, AC15 |
| Duplicate, sold off, zero | AC4, AC6, AC5 |
| First and return visit | AC16; AC17 |
| Phone, portrait | AC13 |
| Motion, screen reader | not applicable: no animation; plain-text answers |

## Constraints

- Rules 1, 2, 5 (file text is data), 7, 8, 9; ET-3, ET-4, ET-7, ET-8, ET-10, ET-13.
- Value and size stay S401's rule. Needs S901, S401, S501.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. Uploading earns nothing: no alert, badge or reward. Owner's-mind PASS (competence 4, moat 3, margin of safety 4, incentives 5, inversion 4): it shows what he owns |
| **Data check** | Stores companies, quantities, cash, file hash, upload time. Sends nothing out. No new library or vendor |
| **Truth check** | Yes. Quantities stored as read; no price stays unknown, never zero (AC16) |
| **Name check** | No new names or art |

Game page fields: none; only an upload control (AC13).

## Out of scope

- Prices, FX and the price job (S405); worth ranges; filed statements.
- Showing cash; splits; more than one account; deleting uploads.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-18 | Broker file format? | From his redacted sample, at plan time | open: Faiz (spec PR) | AC1, AC3, AC11, AC15 |
| 2 | 2026-12-18 | Re-upload replaces the whole snapshot? | Recommended: yes | open: Faiz (spec PR) | AC6 |
| 3 | 2026-12-18 | Keep older snapshots? | Recommended: date and hash only | open: Faiz (spec PR) | AC6 |
| 4 | 2026-12-18 | Row to company, account, hash, upload place? | One symbol rule; one "Broker"; SHA-256 of raw bytes; 2 taps | sources | AC3, AC4, AC11 to AC13 |
| 5 | 2026-12-18 | Names (rule 5); number format? | 80 characters, plain text. Decimal comma, space thousands, dot refused; his sample confirms or changes it | plan gate | AC14, AC15 |
| 6 | 2026-12-18 | Unknown type, cash; confirm before replacing? | Stay unknown. Replace asks once, `confirm=true` (rule 8) | plan gate | AC6, AC11, AC12 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-18 | First version, with Clarify and plan-gate answers | Added AC1 to AC15 | the spec PR |
| 2 | 2026-12-22 | First towers are Masked, not Asleep: no worth range before S503 (mood_v1) | AC7, AC10 retired; added AC16, AC17 | the S404-T5 PR |
