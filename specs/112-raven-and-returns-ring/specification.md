# S112: A raven and a returns ring on the towers

| | |
|---|---|
| Spec issue | #511 |
| Area | game |
| Roadmap sprint | Sprint 6 |
| Written by | main session, from Faiz's go-ahead of 2026-12-25 |

## In plain words

When a company you own files a new yearly report, a raven sits on its tower for a month. Round each tower lies a ring for
its record of good returns: wide water for strong, narrow for mixed, a dry ditch for thin. Not known: only marker posts.

## User stories

- **S112-US1.** As the owner, I want to see that real business news arrived, so that I read reports and not prices.
- **S112-US2.** As the owner, I want to see whether a company has earned good returns for years, so that I judge the
  business, not its price.

## Words used here

| Word | Meaning |
|---|---|
| Raven | A new yearly report has been read |
| Return | A year's operating profit, less an assumed 25% tax, over the money in the business at that year's end |
| Money in the business | All equity plus borrowings less cash |
| Hurdle | 10% a year (D-020), the same for every company |
| Good year | A return at or above the hurdle |
| Returns record | Good years among the latest five fiscal years, a rough proxy (D-003). Never called a moat |

## Acceptance criteria

### S112-AC1 (US1): a raven for a new report

- **Given** held companies, and today's date in Oslo
- **When** the newest report read for a company was published 0 to 30 days ago
- **Then** one raven sits on its tower, clear of the flag; at 31 days it is gone
- **And** a refused report, one dated after today, or an old one read late brings no raven
- Test level: unit, API

### S112-AC2 (US1): the raven says one thing

- **Given** a tower with a raven
- **When** he knocks, or reads the Plain view
- **Then** the line is "New yearly report, published 20 Mar 2026"
- **And** every raven looks the same whatever the report says
- Test level: unit, e2e

### S112-AC3 (US2): the record's rule

- **Given** five fiscal years in a row, the newest at most 18 months old
- **When** all five returns are known, in one currency
- **Then** 5 good years is Strong, 3 or 4 Mixed, 0 to 2 Thin
- **And** a year with operating profit 200, equity 1,000, borrowings 500 and cash 0 returns exactly 10% and is good; with
  profit 199.99 it is not
- Test level: unit

### S112-AC4 (US2): unknown stays unknown

- **Given** a company
- **When** fewer than five years are filed, a year is missing in the middle or claimed twice, a line is missing, the money in
  the business is zero or less, the currency changes, the newest year is too old, or it is not known whether it is a bank
- **Then** the record is unknown and says which of these it is; it is never Thin
- **And** a bank or insurer, and a fund, say "no returns record for a bank" or "for a fund"
- Test level: unit

### S112-AC5 (US2): the ring's shape

- **Given** towers of each kind
- **When** the yard is drawn
- **Then** Strong has a wide ring of water, Mixed a narrow one, Thin a dry ditch without water; unknown has four marker posts
  and no ring; a bank or fund has neither
- **And** they differ without colour, no ring touches the next tower's, and he can walk over it
- Test level: unit, headless 3D

### S112-AC6 (US2): the ring says its number

- **Given** a known record
- **When** he knocks, or reads the Plain view
- **Then** the line is "Returns record (a rough proxy): 4 of 5 years above your 10% hurdle", and under it "It can't say why, or if it
  will last."
- **And** an unknown one says "Returns record: not known", with its reason
- Test level: unit, e2e

### S112-AC7 (US1, US2): it changes nothing else

- **Given** any raven or ring
- **When** size, walls, mood, worth, "What changed?" or a Book page is worked out
- **Then** none reads it, and nothing rewards seeing it
- Test level: unit

### S112-AC8 (US1, US2): practice and real, open and closed

- **Given** no session; the practice town; the real town with the network blocked
- **When** the towers' marks are asked for
- **Then** refused; made-up marks with one raven and every kind of ring, reading no stored row; the held companies' marks, with
  nothing written and no company name in the logs
- Test level: API

### S112-AC9 (US1, US2): no answer

- **Given** the marks fail or have not arrived
- **When** the yard and Plain view draw
- **Then** there is no raven, ring or post, the Plain view says "The reports did not answer", and all else works as before
- Test level: unit, e2e

### S112-AC10 (US1, US2): inside the caps

- **Given** the fullest yard S303-AC8's tests know, every tower with a raven and a ring
- **When** it is counted headless from every side
- **Then** 70 draws on a desktop, 45 on a phone and 100,000 triangles still hold
- Test level: e2e

### S112-AC11 (US1, US2): card, phone and screen reader

- **Given** a 390 x 844 phone or a screen reader
- **When** a tower's card is open
- **Then** the new lines are read after the wall's, and the card still fits and scrolls
- Test level: e2e

### S112-AC12 [manual] (US1, US2): Faiz checks one

- **Given** the deployed app after a weekend report run
- **When** Faiz opens one company with a known record
- **Then** its good years match what he works out from its reports
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (nothing held) | No tower, so no mark |
| Unknown data | AC4, AC5, AC6 |
| Error or offline | AC9 |
| First visit and return visit | AC1: the raven goes by date |
| Phone, portrait | AC10, AC11 |
| Reduced motion | Nothing moves |
| Screen reader | AC11 |

## Constraints

- Rules 1, 2, 3, 5, 6 and 8. The rule and its numbers are one frozen version once a result is shown.
- S407's rule says which report speaks for a year.

## Dependencies

- **S407** (report lines), **S503** (hurdle), **S107** (card), **S313** (towers), **S104** (flag).
- Real marks need the weekend report job on Railway; five years need four reports read.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: both show filed facts and neither reads a price |
| **Data check.** | Stored public report figures. No new table, vendor or library |
| **Truth check.** | Exact decimal code. The assumed tax and the word "proxy" are said |
| **Name check.** | "Raven" and "Returns record" are the handbook's words |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | See a raven, look at the ring |
| Real fact shown visually | A new report; good years out of five |
| Identity score target (0 to 3) | 3 |
| Main task and taps from a cold load | See: 0. Read: 1 tap |
| Plain view | The same lines under each tower |
| Key labels in game voice | None new |

## Out of scope

- Ravens for other news; a "read it" mark; marks on a land, stalls or the library.
- The real tax rate; US companies, whose reports are not read yet.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-25 | Tax is not among the stored lines. How to count it? | Assume 25% for every company; Norway's rate is 22%, so this is a little strict | open: Faiz confirms at spec PR | AC3 |
| 2 | 2026-12-25 | How long does a raven stay? | 30 days from its publishing day: no chore to clear | open: Faiz confirms at spec PR | AC1 |
| 3 | 2026-12-25 | Banks have no such return. Use another? | No ring for banks yet | open: Faiz confirms at spec PR | AC4 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-25 | First version | AC1 to AC12 added | the spec PR |
