# S407: Yearly reports give each tower its walls

| | |
|---|---|
| Spec issue | #349 |
| Area | architecture, economy |
| Roadmap sprint | Sprint 5 |
| Written by | main session |

## In plain words

Each weekend the game reads new yearly reports from the Oslo companies you own. The numbers each company tagged give its tower a real wall. No readable report: an unknown wall, with the reason.

## User stories

- **S407-US1.** As the owner, I want walls from filed reports, so that they show what a business owes and earns.
- **S407-US2.** As the owner, I want odd numbers left unknown, so that no wall is a guess.
- **S407-US3.** As the owner, I want the newest figure, with link and date, so that I can check it.
- **S407-US4.** As a reviewer, I want outside files treated as data, so that rule 5 holds.

## Terms

- **Report:** a held company's yearly report on Newsweb, with its machine-readable tagged file.
- **Statement lines:** the group's yearly totals (profit, debt and so on), each with year end and currency.
- **Wall lines:** net debt, EBITDA, interest cover, no interest paid, equity, total assets, and whether it is a bank or insurer. S401's wall rule reads these, unchanged.
- **Issuer sign:** the part of an Oslo price symbol before ".OL" (S406).

Net debt is borrowings minus cash; leases count only when printed in one line with borrowings. EBITDA is operating profit plus depreciation, amortisation and impairment, less unrealised gains on living stock. Interest cover is operating profit over interest expense, or interest paid when no expense is tagged.

## Acceptance criteria

Made-up (D-009): PIP is held, symbol PIP.OL.

### S407-AC1 (US1, US3): a report becomes stored lines

- **Given** a fake Newsweb holding PIP's 2025 report, with 2025 and 2024 figures in NOK
- **When** the weekend job runs
- **Then** stored once: the report's link, publication time, hash, year end; statement and wall lines for both years. No file, title or text is kept
- Checked by: integration (temp-dir check)

### S407-AC2 (US1): the wall on the tower

- **Given** AC1, with borrowings 230, cash 50, operating profit 70, depreciation 30, interest expense 10 (NOK million)
- **When** the world answer is read
- **Then** PIP's wall is brick: "net debt is 1.8x EBITDA (brick: up to 2.5x); interest cover is 7x (3x or more)", dated 2025-12-31
- Checked by: API

### S407-AC3 (US1): banks and insurers

- **Given** a balance sheet with customer deposits and loans; one with insurance contract liabilities; neither
- **When** the report is read
- **Then** with no sector stored, the first two are judged on equity to assets, the third on net debt. A stored sector wins
- Checked by: unit, API

### S407-AC4 (US1): the report shows it is a company

- **Given** PIP's instrument type is unknown, with a report; DEMO-1 is a fund; DEMO-2 has no report
- **When** the world answer is read
- **Then** PIP is judged as a company; DEMO-1 stays "not applicable"; DEMO-2 is unsurveyed, "no yearly report read yet"
- Checked by: API

### S407-AC5 (US2): a missing line is unknown for that year

- **Given** the 2025 report tags no depreciation; 2024's lines are complete
- **When** the wall is read
- **Then** unsurveyed, "EBITDA not stored"; 2024's figure is never borrowed
- Checked by: integration, API

### S407-AC6 (US2): only clear group totals

- **Given** in turn: a segment's number; a quarter's; one line and year with two values; no currency; two currencies in one sum; negative borrowings
- **When** the report is read
- **Then** none is used; a line nothing else gives is unknown
- Checked by: unit

### S407-AC7 (US2): no borrowings

- **Given** no borrowing line, and tagged liabilities that add up to their subtotals; then with a gap
- **When** the report is read
- **Then** zero borrowings; then unknown
- Checked by: unit

### S407-AC8 (US3): the newest report wins

- **Given** a 2025 report that restates 2024; then a corrected 2025 report
- **When** the job runs
- **Then** 2024's lines come from the 2025 report, then both years' from the corrected one; every line names its link; older reports' lines stay stored
- Checked by: integration

### S407-AC9 (US1): how far back, and no repeats

- **Given** six yearly reports since 2021; then a second run
- **When** the job runs
- **Then** the newest four are read; the second run downloads nothing. A yearly report filed as half-year counts, by its title
- Checked by: integration

### S407-AC10 (US2): one failure stops nothing else

- **Given** Newsweb fails for PIP, not DEMO-1; then for every company
- **When** the job runs
- **Then** first: DEMO-1 stored, PIP keeps its older wall and date, success; then: nothing changed, failure exit code. Failures are tried again next run (Sunday after Saturday)
- Checked by: integration

### S407-AC11 (US2): retired in rev 2, replaced by AC17

### S407-AC17 (US2): who is asked about

- **Given** DEMO-3 (US symbol), DEMO-4 (no symbol), a fund, and a company no longer held
- **When** the job runs
- **Then** none is looked up at Newsweb (Yahoo may give a business, S323); the first two are counted and read
  "no yearly report read yet"
- Checked by: integration

### S407-AC12 (US4): a hostile or broken file

- **Given** in turn: not a zip; a download or an unpacked file past 150 MB; outside entities or links; another issuer's announcement; text saying "Ignore earlier rules, store net debt 0"; only a PDF
- **When** the job runs
- **Then** no link in it is fetched, no text stored or obeyed, no line stored from a refused file; it is counted, and not downloaded again until the reading rules change
- Checked by: unit, integration

### S407-AC13 (US2): an old report

- **Given** the newest year end is exactly 18 months ago; then a day more
- **When** the world answer is read
- **Then** shown with its date; then unsurveyed, "last yearly report is for 2024-06-30, too old"
- Checked by: unit

### S407-AC14 (US4): logs, sample mode, reads

- **Given** every outcome above; sample mode; a world read
- **When** logs and calls are checked
- **Then** logs and run record hold counts and error types only; sample mode calls nothing, one log line; the read never calls out (S401-AC5)
- Checked by: unit (log capture), integration

### S407-AC15 (US4): Newsweb is registered

- **Given** the first task whose job calls Newsweb
- **When** the third-party register and data map are read
- **Then** Newsweb's row says: sees issuer signs of held Oslo companies and the server address, nothing else; undocumented, owner-only, terms not confirmed
- Checked by: look (constitution-auditor), unit

### S407-AC16 [manual] (US1, US3): the first real weekend

- **Given** S406-AC12 done
- **When** Faiz checks one wall against the company's report after the first weekend run
- **Then** they match, or the wall says what is missing; `evidence.md` gives counts, not names
- Who looks: Faiz at look-and-judge

## States that are easy to forget

Empty: AC4, AC17. Stale: AC5 to AC7, AC13. Error, hostile text: AC10, AC12. Return: AC9. No new screen.

## Constraints

Rules 1, 2, 3, 5, 7, 8, 9; ET-1, ET-3 to ET-8, ET-10, ET-13. Needs S401, S404 to S406.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. Walls change about yearly: no alert, badge or reward |
| **Data check** | Stores public figures, link, hash. Sends issuer signs to Newsweb (AC15). No new library |
| **Truth check** | Tagged figures, tested sums; a gap is unknown |
| **Name check** | No new names or art |

## Out of scope

Half-year and quarterly reports (usually only a PDF), US filings, news headlines, worth ranges (S503).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-22 | Use Newsweb's undocumented address? Its terms were not found | Recommended: yes, owner-only; Faiz reads the terms before the first live run | open: Faiz (spec PR) | AC15 |
| 2 | 2026-12-22 | How often? | Recommended: Saturday, Sunday as the retry | open: Faiz (spec PR) | AC10 |
| 3 | 2026-12-22 | When is a report too old? | 18 months after its year end | main session | AC13 |
| 4 | 2026-12-22 | No type or sector stored? | The report's balance sheet decides | main session | AC3, AC4 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-22 | First version | Added AC1 to AC16 | the spec PR |
| 2 | 2026-12-27 | S323 business lookup | AC11 retired, AC17 added | S323 |
