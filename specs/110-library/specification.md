# S110: The library

| | |
|---|---|
| Spec issue | #450 |
| Area | game |
| Roadmap sprint | None yet |
| Written by | main session, from Faiz's message of 2026-12-23 |

## In plain words

In your yard, a library has a place for each company you hold. A book means its yearly Newsweb report is read. Open it
for the figures, year by year, and the report's link.

## User stories

- **S110-US1.** As the owner, I want to see which reports the game has read, so that I know what it knows.
- **S110-US2.** As the owner, I want to read the figures year by year, so that I understand the business.
- **S110-US3.** As the owner, I want a link to the source, so that I can check the game.

## Words used here

| Word | Meaning |
|---|---|
| Report | A yearly report S407 fetched from Newsweb, with its outcome |
| Read | It gave one of AC4's nine figures; years with none are unlisted |
| Book | How a company with a read report shows on the shelf |
| Figure | One stored statement line for one year |
| Real town | The world answer's mode is `real` |

Examples are made up: Pip's Lemonade, DEMO-1.

## Acceptance criteria

### S110-AC1 (US1): the building and its panel

- **Given** a signed-in owner in the real town
- **When** he stands within 2 m of the library
- **Then** a plate says "Library" and "Look in (K)", on a phone "Look in" (the nearest tower or building has it); K, a click or a
  tap opens its panel; Esc, "Walk on" or walking away closes it
- **And** none held, or a failed read, shows the States table's line
- Test level: e2e

### S110-AC2 (US1): the shelves show what is read

- **Given** none to 32 held companies, some with a read report
- **When** the yard is drawn
- **Then** each has one place, in name order; a read one is a book, any other a gap with mist; every book looks the same, whatever its
  figures; one whose newest year is past S407's 18 months has mist over it; past 32, the panel lists the rest; no answer: mist, no books
- **And** S303-AC8's caps hold with 32 towers and twelve stalls
- Test level: unit, headless 3D

### S110-AC3 (US1): the list says why

- **Given** Pip's Lemonade read for 2025; DEMO-1 with no report looked for yet; DEMO-2 whose only report was refused; DEMO-3 not
  on the Oslo exchange; DEMO-4 a fund; DEMO-5 whose exchange is unknown
- **When** the panel opens
- **Then** all are listed in name order: "2025"; "Not read yet"; "Could not be read"; "Reports come from Oslo only"; "A fund: no
  report"; "Exchange not known"
- **And** a company with a read report and a newer refused one shows its read year, and inside it "A newer report could not be read"; one past 18 months says "2023, too old"
- Test level: API, unit

### S110-AC4 (US2): a company's figures, year by year

- **Given** Pip's Lemonade with figures for 2025 and 2024, where 2025's report restates 2024's cash and has no interest paid
- **When** he opens it
- **Then** up to four years show, newest first, with the currency and nine figures: operating profit, interest paid, profit to
  the owners, equity, everything it has, cash, borrowings, spent on equipment, shares; 2024's come from 2025's report, by S407's rule; interest paid for 2025 says
  "not found", never 0
- Test level: API, e2e

### S110-AC5 (US2): figures as people read them

- **Given** 1 234 567 890 NOK, 950 000 NOK, -45 600 000 NOK, 4 000 NOK, 0 NOK, 12 345 678 shares
- **When** they are shown
- **Then** "1 235 million", "0.95 million", "-46 million", "4 000", "0", "12.3 million"; the currency is named once per year
- Test level: unit

### S110-AC6 (US3): the source

- **Given** a read report published on 2026-03-20
- **When** its company is open
- **Then** "Published 20 Mar 2026" and "Read it on Newsweb" show for the newest report; the link opens that announcement in a new tab and
  tells it nothing about the game; an address outside Newsweb is never a link
- Test level: API, e2e

### S110-AC7 (US1): looking never fetches

- **Given** the library's routes
- **When** they are called with the network blocked
- **Then** they answer from what is stored, write nothing, and hold only held companies
- Test level: API

### S110-AC8 (US1): closed when signed out; not in the sample town

- **Given** no session; then the sample town
- **When** the routes are called and the yard opens
- **Then** 401; then 404 and no building drawn. Logs hold no company name
- Test level: API, e2e

### S110-AC9 (US2): no grade, no push

- **Given** any stored figures
- **When** the panel shows them
- **Then** no arrow, percent change, colour, rank or verdict stands beside them, and no banned word shows
- Test level: unit

### S110-AC10 (US1, US2): Plain view, keys and phone

- **Given** the Plain view, a keyboard only, or a 390 x 844 phone
- **When** he opens the library and one company
- **Then** both work and hold the same words as the yard's panel; focus moves in and back; one year shows at a time on the phone with
  a button for each other year; targets are 44 px or more; the panel's fixed words are 35 or fewer
- Test level: e2e

### S110-AC11 [manual] (US2, US3): Faiz looks

- **Given** the deployed app after a weekend run
- **When** Faiz opens one company and its report on Newsweb
- **Then** two figures he picks match the report
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (nothing held) | The panel says "Upload your holdings first"; no book, no gap |
| No report read yet | AC2, AC3 |
| Unknown data | AC4: "not found" |
| Error or offline | "The library did not answer", with the panel still closable |
| First visit and return visit | AC2: shelves come from what is stored |
| Phone, portrait | AC10 |
| Reduced motion | Nothing moves |
| Screen reader | AC10 |

## Constraints

- Rules 1, 2, 5, 6, 8; ET-3 (source and date), ET-4, ET-9, ET-10, ET-11 (one formatter).
- A building in the yard, not a new place (question #451), so 3D rule 4 does not apply.

## Dependencies

- **S407**: the stored reports and figures (S407-T4), and the weekend job that fills them (S407-T6, S407-T8). Before its
  first run the library stands with empty shelves.
- **S109**: the shared plate (S109-T4). **S107**: the plate itself.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: figures and a source, no grade, change, price or reward for reading |
| **Data check.** | Shows stored public company figures for companies he holds. Sends nothing; the link is his own press. No library or vendor |
| **Truth check.** | Figures are S407's stored lines; the only maths is rounding, tested on exact values. A missing line says "not found" |
| **Name check.** | "Library" is a plain word; no art from outside |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Look in at the library, open a book |
| Real fact shown visually | One book per company whose report is read |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Open a company's figures: 2 taps when there |
| Plain view | AC10 |
| Key labels in game voice | "Look in", "Read it on Newsweb", "Walk on" |

## Out of scope

- Revenue: S407 does not store it. Half-year reports, news and other announcements; US reports.
- Charts, notes, followed companies (S109).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | Report figures, or all announcements? | Yearly reports: what the game captures today | open: Faiz (spec PR) | AC3, AC4 |
| 2 | 2026-12-23 | Which figures? | Nine of the lines S407 stores, the ones an owner reads first | open: Faiz (spec PR) | AC4 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-23 | First version | AC1 to AC11 added | the spec PR |
| 2 | 2026-12-24 | "Read" tied to the nine figures | none | T1's |
