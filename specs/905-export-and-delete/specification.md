# S905: Save, delete and bring back my data

| | |
|---|---|
| Spec issue | #403 |
| Area | compliance |
| Roadmap sprint | Sprint 6 |
| Written by | main session. Source: handbook 09-compliance section 4.1 |

## In plain words

From the Menu you can save one file with everything the game holds about you, delete all of it, and bring a saved file back into an empty town.

## User stories

- **S905-US1.** As the owner, I want a copy of everything kept, so that my data is mine.
- **S905-US2.** As the owner, I want to delete all of it, so that nothing stays when I say so.
- **S905-US3.** As the owner, I want to bring a copy back, so that a delete is not the end.

Three kinds of record:

- **My records:** companies, account, uploads, holdings, prices, reports, worth ranges, whys, look backs, Book pages.
- **Game records:** exchange rates, job runs, nightly snapshots; written even for an empty town.
- **Sign-in records:** sessions and failed sign-ins.

## Acceptance criteria

### S905-AC1 (US1): the copy holds everything

- **Given** at least one row in every table of my records and game records
- **When** the owner asks for a copy
- **Then** one file, `mr-market-<Oslo day>.json`, holds every row and field from one moment, and when it was made
- **And** it names what is left out, the sign-in records; an empty town gives a valid empty copy
- Test level: API

### S905-AC2 (US1): the copy tells the truth

- **Given** a quantity of 12.5, a ten-decimal price, unknown cash, a name with quotes and "ø"
- **When** the copy is read
- **Then** each number is as stored, never rounded; unknown is empty, never 0; words are unchanged
- Test level: unit, API

### S905-AC3 (US1, US2): a new kind of record cannot be forgotten

- **Given** any table a migration makes
- **When** the tests run
- **Then** each has one of the three kinds; one without fails the build
- Test level: unit

### S905-AC4 (US2): delete removes everything

- **Given** AC1's rows, and a confirmed delete
- **When** it ends
- **Then** no row of mine or the game's is left; he is still signed in; the town reads as empty (S401-AC8)
- Test level: API

### S905-AC5 (US2, US3): all or nothing

- **Given** a delete or bring back, unconfirmed; then confirmed but failing part way
- **When** each ends
- **Then** nothing has changed
- Test level: API

### S905-AC6 (US3): there and back

- **Given** a copy, then a delete
- **When** the copy is brought back, and a new copy is saved
- **Then** both copies hold the same rows, field for field; the town reads as before
- Test level: API, also on Postgres in CI

### S905-AC7 (US3): only into an empty town

- **Given** any row of my records
- **When** a copy is brought back
- **Then** "Delete everything first"; nothing changes
- **And** game records alone do not refuse it: the copy's replace them
- Test level: API

### S905-AC8 (US3): a bad file stores nothing

- **Given** in turn an empty file; half a copy; another kind of file; an unknown table or field; a missing required field; a wrong type; a number or text too long to store exactly; a link to a missing row; a row twice; over 64 MB
- **When** it is brought back
- **Then** nothing is stored; one plain line says so, with no value from it
- Test level: unit, API

### S905-AC9 (US3): an older copy still works

- **Given** a copy older than a table or optional field
- **When** it is brought back
- **Then** that table is empty, that field unknown, the rest as saved
- **And** a made-up first-version copy stays in the tests
- Test level: unit, API

### S905-AC10 (US1-3): closed to everyone else

- **Given** no session; then sample mode (S402)
- **When** any of the three is asked for
- **Then** signed out: 401; sample mode: refused; no table of his is read or changed
- Test level: API

### S905-AC11 (US1, US2): a limit on each

- **Given** 10 copies, or 5 deletes and bring backs together, in the last hour
- **When** one more is asked for
- **Then** it is refused with "Too many tries. Wait an hour." before his data is read; refused tries do not count
- Test level: unit, API

### S905-AC12 (US1): logs hold nothing of it

- **Given** every outcome above, failures included
- **When** logs and error answers are read
- **Then** they hold outcome, row count and error type only
- Test level: API

### S905-AC13 (US1): saving from the Menu

- **Given** the real town, empty or not, its Menu showing
- **When** the owner presses Menu, "Your data", "Save a copy"
- **Then** the file is saved: three taps. The panel says to keep it private
- **And** the practice town shows no "Your data"
- Test level: unit, e2e

### S905-AC14 (US2): deleting on the screen

- **Given** the panel open
- **When** he presses "Delete everything"
- **Then** it says what goes, that only a copy can undo it, that the host's backups may last longer; it offers "Save a copy"; the last button works once DELETE is typed, in any case
- **And** then "Everything is deleted." shows, this browser's marks for the game are cleared; closing shows the empty town
- Test level: unit, e2e

### S905-AC15 (US3): bringing back on the screen

- **Given** an empty town and the panel open
- **When** he presses "Bring a copy back" and picks one
- **Then** it says "Your copy is back." and the day it was made; closing shows his towers
- Test level: e2e

### S905-AC16 (US1-3): the screen never claims more than the server

- **Given** a lost connection, refusal or failure
- **When** a step ends
- **Then** no file or success shows; one plain line says what to do; a lost delete or bring back reads "not known, reload"
- Test level: unit, e2e

### S905-AC17 (US1-3): keyboard, reader, phone and words

- **Given** the panel open
- **When** used
- **Then** it is a named dialog, focus starts on its heading, typing walks no hero, Esc closes it and returns focus, each result is announced once; at 390 x 844 and 360 x 640 no text is cut, buttons are 44 px or more, the stick hides
- **And** each step shows at most 35 words, none banned
- Test level: unit, e2e

### S905-AC18 [manual] (US1): a real copy

- **Given** the deployed app
- **When** Faiz saves a copy and opens it
- **Then** he finds his companies in it. He deletes nothing
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC1, AC4, AC13 |
| Unknown data | AC2, AC9 |
| Error or offline | AC5, AC8, AC16 |
| First visit and return visit | AC4, AC15 |
| Phone, portrait | AC17 |
| Reduced motion | Nothing moves |
| Screen reader | AC17 |

## Constraints

- Rules 2, 5 (a copy is outside text), 8, 9. No new library.
- Typing DELETE breaks "selecting acts" (player rule 11): a delete is final.
- S403's "no code deletes a snapshot" gets this exception by a revision in the delete task.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: nothing speaks of prices or asks him back |
| **Data check** | No new field. The file goes to the owner's browser only |
| **Truth check** | Yes: stored values |
| **Name check** | None |

## Out of scope

- Reading, changing or deleting one company, upload or why.
- Bringing back over 64 MB.
- Timed or encrypted copies; the host's backups; thinning old rows.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | Is a bring back part of this? | Recommended: yes; the roadmap asks for the round trip | open: Faiz (spec PR) | AC6 to AC9, AC15 |
| 2 | 2026-12-23 | Delete prices, rates, job runs and snapshots too? | Recommended: yes; they show what he owned. Sign-in records stay | open: Faiz (spec PR) | AC4 |
| 3 | 2026-12-23 | Ask the passphrase before a delete? | Recommended: no; a typed word stops a slip | open: Faiz (spec PR) | AC14 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-23 | First version | AC1 to AC18 | the spec PR |
