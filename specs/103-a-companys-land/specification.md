# S103: Walk into a company's land

| | |
|---|---|
| Spec issue | #428 |
| Area | game |
| Roadmap sprint | Sprint 5 |
| Written by | main session, for Faiz, 2026-12-23 |

## In plain words

Knock on a tower and go in. You stand on that company's own land: its keep up close, a stone showing how strong its walls are, and Mr Market waiting with his price. The business comes first.

## User stories

- **S103-US1.** As the owner, I want to walk into one company's land, so that I see one business at a time.
- **S103-US2.** As the owner, I want its walls explained there, so that I learn strong from weak.
- **S103-US3.** As the owner, I want his price only when I walk up to him, so that the business comes first.
- **S103-US4.** As a phone, keyboard or screen-reader player, I want the same.

A **land** is one tower's place, with four **spots**: the keep's door, wall stone, cart and gate. **Next to** is S302's 2 m reach. A **reason** is the world answer's line for a fact.

## Acceptance criteria

### S103-AC1 (US1): going in

- **Given** a tower's card open, the yard's models drawn
- **When** the player presses "Go in"
- **Then** the screen fades, the company's name shows, and within 1 second the hero stands on its land, facing its keep
- **And** a second press changes nothing; Esc or a tap skips the fade; reduced motion makes it an instant cut, name shown
- **And** Pip's card keeps "Watch his four days"
- Test level: unit, e2e

### S103-AC2 (US1): coming back

- **Given** the hero on a land
- **When** he uses "Back to the yard" by the gate, or "Go out" on the keep's card
- **Then** the same fade leads to the yard, hero and view as he left them, focus on the Knock button
- Test level: unit, e2e

### S103-AC3 (US1): the keep is the yard's tower, closer

- **Given** any tower
- **When** its land is drawn
- **Then** the keep has the yard tower's colour, battlements and marks, 1.5 times as large; an unknown tower is the same haze
- **And** at arrival the whole keep, the stone and the cart are in view at 1440 x 900, 390 x 844 and 360 x 640
- **And** its door opens the yard's tower card, with "Go out" for "Go in"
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
- **Then** a card shows the wall's words, its place ("Second strongest of five."), the reason, and "Figures dated" with the fact's date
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
- **When** it fails to draw, or an upload removes its company
- **Then** the player is in the yard, where he stood, told "That land could not be shown."
- **And** an upload that keeps the company redraws its land
- Test level: unit, e2e

### S103-AC10 (US4): the land in the Plain view

- **Given** the Plain view opened on a land, or "Its land" pressed in the yard's list, with or without 3D
- **When** it shows
- **Then** it lists the name, wall words, place, reason, source and date, size and its reason, then S101's worth lines; "Back to all towers" returns
- **And** the Plain and 3D views always show the same place
- Test level: unit, e2e

### S103-AC11 (US4): keyboard, touch and screen reader

- **Given** a land
- **When** it is played by keyboard, by touch at 390 x 844, or read aloud
- **Then** each spot's plate names spot and act, with K on a desktop only; one plate and one card at most; a card takes focus, Esc closes it, focus returns; the stick hides
- **And** each arrival is announced once by the company's name, which names the canvas; fixed lines have 12 words at most, none banned; the arrival screen 35
- Test level: unit, e2e

### S103-AC12 (US1): no land goes live before the yard is measured

- **Given** the live app
- **When** the performance table lacks the yard's frame rate on Faiz's phone (S312-AC9)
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
| Unknown data | AC3 to AC6 |
| Error or offline | AC9; no new request |
| First visit and return visit | AC7; a reload starts in the yard |
| Phone, portrait | AC3, AC11 |
| Reduced motion | AC1, AC2 |
| Screen reader | AC10, AC11 |

## Constraints

- Rules 2, 6, 7: the browser computes no amount; no reward; no new library, model file or service.
- D-028: Pip's practice land has the stall; others look alike.
- The guide, "What changed?" and town line stay in the yard.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: a price shows only next to the cart; nothing calls him there |
| **Data check.** | The world answer's facts; nothing stored or sent; no vendor or library |
| **Truth check.** | No number is made; unknown is haze with its reason |
| **Name check.** | Plain words; no new art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Read the wall stone, on a company's land |
| Real fact shown | Its wall among five; keep; mood |
| Identity score target | 2 |
| Main task and taps | Read the stone: 3 (knock, go in, read) |
| Key labels | "Go in", "Read it" |

## Out of scope

- The returns ring (S505); figures by year; a quiz; the practice hand-over; bells, ravens; more themes.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | Every company's price, on its land? The yard shows one a day | Yes: he never calls | open: Faiz confirms at spec PR | AC6 |
| 2 | 2026-12-23 | Wait for the phone measurement? | Yes (3D rule 4): build now, open after | open: Faiz confirms at spec PR | AC12 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-23 | First version | AC1 to AC13 added | the spec PR |
