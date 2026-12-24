# S103: Walk into a company's land

| | |
|---|---|
| Spec issue | #428 |
| Area | game |
| Roadmap sprint | Sprint 5 |
| Written by | main session, 2026-12-23 |

## In plain words

Go into a tower and stand on its company's land: its keep, a stone about its walls, and Mr Market with his price.

## User stories

- **S103-US1.** As the owner, I want to walk into one company's land, one business at a time.
- **S103-US2.** As the owner, I want its walls explained, so that I learn strong from weak.
- **S103-US3.** As the owner, I want his price only when I walk up to him, so the business comes first.
- **S103-US4.** As a phone, keyboard or screen-reader player, I want these.

A **land** is one tower's place, with four **spots**: the keep's door, wall stone, cart and gate. **Next to** is S302's 2 m reach.

## Acceptance criteria

### S103-AC1 (US1): going in

- **Given** a tower's card open, the yard's models drawn
- **When** the player presses "Go in"
- **Then** the screen fades out and in (0.8 seconds, plus loading), the company's name shows, and the hero stands on its land, facing its keep
- **And** a second press changes nothing; Esc or a tap skips the fade; reduced motion makes it an instant cut, name shown
- **And** Pip's card keeps "Watch his four days"
- Test level: unit, e2e

### S103-AC2 (US1): coming back

- **Given** the hero on a land
- **When** he uses "Go out" at the gate or on the keep's card
- **Then** the same fade leads to the yard, hero and view as he left them, focus as after a closed card (S107-AC4)
- Test level: unit, e2e

### S103-AC3 (US1): retired in rev 2, replaced by S103-AC14

### S103-AC14 (US1): the keep is the yard's tower, closer

- **Given** any tower
- **When** its land is drawn
- **Then** the keep is the yard's tower, 1.5 times as large, with its colour, battlements, why flag and S313's unknown marks
- **And** at arrival the whole keep, the stone and the cart are in view at 1440 x 900, 390 x 844 and 360 x 640
- **And** its door opens the tower card, with "Go out" for "Go in" and no cart line
- Test level: unit, e2e

### S103-AC4 (US2): the wall stone shows where the walls stand

- **Given** a land
- **When** the wall stone is drawn
- **Then** it has five courses, from the top basalt, granite, brick, timber, rotted, and one plank sticks out at the company's own
- **And** an unsurveyed or unrecognised wall is a stone in haze, no plank; a fund's is a bare stone, no courses
- Test level: unit (every wall word, null, unknown), headless 3D

### S103-AC5 (US2): reading the wall stone

- **Given** the hero next to the stone
- **When** the player chooses "Read it" (K, click or tap)
- **Then** a card shows the wall's words, its place (strongest, second strongest, middle, second weakest or weakest of five), the reason, and "Figures dated" with the fact's date; a missing one reads "not known"
- **And** an unsurveyed wall says "Walls: unknown.", a fund "No walls to judge.", each with its reason, no place or date
- Test level: unit, e2e

### S103-AC6 (US3): Mr Market waits by the path

- **Given** the hero just arrived
- **When** the player looks round
- **Then** Mr Market's pose shows this company's mood, Masked and Asleep included; no price, worth guess or mood word is on the screen
- **And** next to him, his slate shows S101's shout for this company and "Weigh it" (K, click or tap) opens S101's worth panel; walking away closes both
- **And** the yard never says which land has a new price or mood
- Test level: unit, e2e

### S103-AC7 (US1): nothing is counted, stored or sent

- **Given** several lands
- **When** every spot is read
- **Then** only the game's own files are requested, no storage key is written, no land is counted or marked
- Test level: e2e

### S103-AC8 (US1): a land is light

- **Given** the yard drawn
- **When** a land shows
- **Then** no new model file is fetched; it draws at most 120 calls on a desktop, 80 on a phone
- **And** ten visits leave as many shapes and pictures in memory as one
- Test level: e2e (headless count)

### S103-AC9 (US1): a land that cannot be shown leads home

- **Given** a land
- **When** it fails to draw, or the answer fails or loses its company
- **Then** the player is in the yard, where he stood, told "That land could not be shown."
- **And** a lost picture (S312) returns as the same land
- Test level: unit, e2e

### S103-AC10 (US4): the land in the Plain view

- **Given** the Plain view opened on a land, or "Its land" pressed in the yard's list, with or without 3D
- **When** it shows
- **Then** it lists the name, wall words, place, reason, source and date, size and its reason, then "Weigh it", which opens S101's worth lines; "Back to all towers" returns; every listed tower has one
- **And** the Plain and 3D views always show the same place
- Test level: unit, e2e

### S103-AC11 (US4): retired in rev 2, replaced by S103-AC15

### S103-AC15 (US4): keyboard, touch and screen reader

- **Given** a land
- **When** it is played by keyboard, by touch at 390 x 844, or read aloud
- **Then** each spot's plate names spot and act, with K on a desktop only; one plate and one card at most; a card takes focus, Esc closes it, focus returns; the stick hides
- **And** each arrival is announced once by the company's name; the canvas is named as the yard's is; fixed lines have 12 words at most, none banned; the arrival screen 35
- Test level: unit, e2e

### S103-AC12 (US1): no land goes live before the yard is measured

- **Given** the live app
- **When** the performance table lacks two yard runs of 30 frames a second or more on Faiz's phone (S312-AC9)
- **Then** "Go in" and "Its land" are not there; test builds have both
- Test level: unit

### S103-AC13 [manual] (US1, US2): a land feels like a place

- **Given** the deployed app
- **When** Faiz goes into three companies, on phone and desktop
- **Then** the stone tells him, unread, whether the walls are strong, and he meets the business before the price
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | Not applicable: no land |
| Unknown data | AC4 to AC6, AC14 |
| Error or offline | AC9 |
| First visit and return visit | AC7; a reload starts in the yard |
| Phone, portrait | AC14, AC15 |
| Reduced motion | AC1 |
| Screen reader | AC10, AC15 |

## Constraints

- The browser computes no amount; no reward, new library, model file or service.
- D-028: only Pip's practice land has the stall.
- The guide, "What changed?", town line, Menu and speed check stay in the yard.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No. Every price can be seen; nothing calls him |
| **Data check.** | The world answer's facts; nothing stored or sent |
| **Truth check.** | No number is made; an unknown is marked, with its reason |
| **Name check.** | Plain words; no new art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Read the wall stone |
| Real fact shown | Wall, size, mood |
| Identity score target | 2 |
| Main task and taps | Read the stone: 1; 3 from the yard |
| Key labels | "Go in", "Read it" |

## Out of scope

- The returns ring (S505); figures by year; a quiz; the practice hand-over.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | Every company's price? | Yes: he never calls | Faiz, by merging #432 | AC6 |
| 2 | 2026-12-23 | Open only after the phone measurement? | Yes | Faiz, by merging #432 | AC12 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-23 | First version | AC1 to AC13 added | the spec PR |
| 2 | 2026-12-24 | S313's unknown towers; word cap: fixed lines | AC3, AC11 retired; AC14, AC15 added | S103-T5's |
