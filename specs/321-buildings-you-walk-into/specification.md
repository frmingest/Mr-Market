# S321: Buildings you walk into

| | |
|---|---|
| Spec issue | #562 |
| Area | 3D |
| Roadmap sprint | 6 |
| Written by | spec-writer |

## In plain words

On your computer, two village houses open. In the Hall of Records your whys and the yearly reports stand as books. In
the Town Hall, five boards show what the game does not know.

## User stories

- **S321-US1.** As the owner, I want to walk into a house, so that the village is real.
- **S321-US2.** As the owner, I want one archive, so that I can reread my reasons.
- **S321-US3.** As the owner, I want to see what is unknown, so that I know my gaps.

## Words used here

**Courtyard** and **computer** are S319's; **why** S104's, **look back** S108's, **read** and **too old** S110's.

## Acceptance criteria

### S321-AC1 (US1): which doors open

- **Given** the courtyard
- **When** he stands within 2 m of the Hall of Records or Town Hall
- **Then** its plate shows its name and "Go in (K)"; K or a click goes in
- **And** the other five keep S319's closed line; yard, phone and sample town have no room; no room file loads before
  he goes in
- Test level: unit, e2e

### S321-AC2 (US1): in and out

- **Given** an open door
- **When** he goes in, and later presses K at the room's door ("Go out")
- **Then** S103-AC1's fade runs with the house's name; reduced motion cuts
- **And** going out, he stands 1.5 m before that door, view as he left it; a reload starts in the courtyard
- Test level: unit, e2e

### S321-AC3 (US1): Aladdin's rooms

- **Given** a room
- **When** drawn
- **Then** the Hall of Records is 18 by 16 m and 6 m high, the Town Hall 22 by 19 m and 7 m high, one door each, south;
  he arrives 5 m and 6 m inside, facing north
- **And** he can walk to every shelf, board and door; the camera stays 0.3 m inside walls, floor and ceiling; under 1.2 m from him, he is not drawn
- Test level: unit, headless 3D

### S321-AC4 (US2): a shelf of whys

- **Given** held companies
- **When** the Hall of Records is drawn
- **Then** three north bookcases hold 36 places, one per company in name order: a book where a why is pinned, bare where none is
- **And** books look the same, but only a look back due adds a cracked seal; earlier whys add none; past 36, the panel lists the rest
- Test level: unit, headless 3D

### S321-AC5 (US2): reading a why

- **Given** Pip's Lemonade (made up) with two whys, the older with an answered look back
- **When** he presses K at the shelf ("Your whys") and picks it
- **Then** the current why shows its day, both lines, and that day's wall with reason and statement date; the older
  has its own page, with each answered look back: six or twelve months, day, answer
- **And** a due look back has S108's button; a missing why S104's words and button; no why can be changed or deleted
- Test level: API, unit, e2e

### S321-AC6 (US2): the library moves in

- **Given** the courtyard
- **When** he enters the Hall of Records
- **Then** S110's bookcase stands on the west wall, as S110-AC2 to AC10 say; none stands outside; the yard keeps its own
- Test level: unit, e2e

### S321-AC7 (US3): five boards

- **Given** held companies
- **When** the Town Hall is drawn
- **Then** five boards hang, each with one line and a mark per company in name order; the first is largest, mid north wall:

| Board | Marks | Line |
|---|---|---|
| Your companies | shield | "30 companies" |
| Sizes | shield; in mist: unknown | "2 sizes unknown" |
| Walls | shield; in mist: unsurveyed; bare hook: fund | "6 walls unknown" |
| Reports | book: read; in mist: too old; mist alone: none, for any reason; bare hook: fund | "5 with no report, 1 too old" |
| Whys | flag: pinned; bare pole: none | "3 with no why" |

- **And** zero parts drop, one is singular; all zero says "None unknown" (Sizes, Walls), "All read" or "None missing"; only funds, "No reports needed"; past 40, a line counts the rest
- Test level: unit, headless 3D

### S321-AC8 (US3): a board names them

- **Given** him within 2 m of a board
- **When** he presses K ("Read it")
- **Then** a panel lists the counted companies by name; unknown sizes and walls add the stored reason, Reports S110-AC3's words
- Test level: unit, e2e

### S321-AC9 (US2, US3): unread is not empty

- **Given** an answer waiting, failed or empty
- **When** a room is drawn
- **Then** each shelf or board needing a waiting or failed one wears a dust sheet: "Not read yet." or "Could not be
  read.", no count
- **And** with no companies all are bare: "Upload your holdings first"; an unrecognised value counts as unknown
- Test level: unit, e2e

### S321-AC10 (US2, US3): no grade, nothing leaks

- **Given** any answers
- **When** boards, whys shelf or their panels show them
- **Then** no wall grade (except in a why), price figure, mood, worth, percent, rank, return, score or "x of y" shows; no
  mark differs by colour alone; furniture never changes
- **And** S104-AC7 holds for every why; signed out, 401; sample mode, 404; looking stores nothing and asks no outside source
- Test level: API, unit

### S321-AC11 (US1): failure returns him

- **Given** a room that fails to load or draw
- **When** he goes in
- **Then** he stands outside that door, told "That room could not open. The Plain view has its facts."; a lost picture
  (S312) returns as the same room
- Test level: e2e

### S321-AC12 (US1): budget

- **Given** each room with 40 companies and every mark
- **When** counted headless from door, middle and corners
- **Then** at most 80 draws, 60,000 triangles, 1 MB of models each; ten visits leave memory as one does
- Test level: headless 3D, e2e

### S321-AC13 (US1, US2, US3): Plain view, keys, screen reader

- **Given** a room
- **When** used by Plain view, keyboard or screen reader
- **Then** its Plain view holds the same facts; on a computer the town's Plain view opens it in one tap, also without WebGL
- **And** all works by keyboard; panels are named dialogs, Esc closes, focus returns; arrival is announced once; 35
  fixed words a screen at most
- Test level: unit, e2e

### S321-AC14 [manual] (US1): fast enough

- **Given** the deployed rooms on his computer
- **When** he runs the speed check twice in each
- **Then** each average is 30 frames a second or more (target 45)
- Who looks: Faiz

### S321-AC15 [manual] (US1, US2, US3): Faiz looks

- **Given** the deployed app
- **When** he visits both rooms
- **Then** he can say what each board shows, no panel open; none feels like a score
- Who looks: Faiz

## States that are easy to forget

Empty, unknown: AC9. Error: AC9, AC11. Return visit, reduced motion: AC2. Phone: AC1. Screen reader: AC13.

## Constraints

- Rules 1, 2, 5 to 9; ET-4, ET-8; D-078. No new library; only CC0 models. Facts: S401, S110, S104, S108.
- **S319** lands first. The code PR revises S319-AC7, S110-AC1 and S110-AC2.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no price, return or reward. Owner's-mind test: pass |
| **Data check.** | Newly shown: earlier whys, look-back answers. Nothing new stored or sent |
| **Truth check.** | Counts are tested code; unknown is mist |
| **Name check.** | S319's names |

**Game page fields:** Verb: take down a why; read a board. Real fact: which whys exist; what is unknown. Identity score
target: 2. Main task inside: a why, 2 taps; a board, 0.

## Out of scope

- **Weather Tower, Mint:** no stored figures (rule 7).
- **Cartographer, Archive, Workshop:** Aladdin's opened flat pages.
- Scoreboard, levels (S113, #566); phone rooms; whys of companies not held.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-27 | Show earlier whys and look-back answers? | Recommended: yes, read only | open: Faiz | AC5 |
| 2 | 2026-12-27 | May boards count what is missing? | Recommended: yes, never "x of y" | open: Faiz | AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-27 | First version | AC1 to AC15 | spec PR |
