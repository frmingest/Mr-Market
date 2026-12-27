# S201: A newcomer's first ten minutes

| | |
|---|---|
| Spec issue | #202 |
| Area | player experience |
| Roadmap sprint | Sprint 2 (before any second place ships) |
| Written by | Player Experience Lead (seed); rev 2 main session |

## In plain words

A newcomer lands in the yard with no tap. One guide line at the top says what to do now: walk up to a tower, learn height and colour, find the fog, open the Plain view. One tap on Skip hides it for good. Nothing is rewarded.

## User stories

- **S201-US1.** As a newcomer, I want to learn the yard by walking it, so that I understand it before any number.
- **S201-US2.** As a newcomer who knows the game, I want to skip in one tap, so that the guide never blocks me.
- **S201-US3.** As a newcomer, I want one line that says what to do next, so that I never wonder where to go.
- **S201-US4.** As a returning newcomer, I want the guide to resume, so that it never repeats.
- **S201-US5.** As the owner, I want the guide kept in this browser only, so that it touches no data of mine.

## Acceptance criteria

A **newcomer** is a browser that has not finished or skipped the guide. **Next to** a tower is within 2 m of its edge (S313-AC6). Taps: the committed tap script, desktop and 390 x 844 touch; holds apart. Retired criteria: Revisions.

### S201-AC1 (US1): retired in rev 3, replaced by S201-AC27

### S201-AC27 (US1): the bare address opens the town

- **Given** a browser with no saved state
- **When** the player opens the bare address
- **Then** S319-AC1's place is drawn and named, after 0 taps
- Test level: e2e

### S201-AC15 [manual] (US1): a stranger understands it

- **Given** a person who has never seen the app, on a real phone
- **When** they play from a cold load with no help
- **Then** they say, in their own words, what the yard taught and what to do next
- Who looks: one real newcomer at look-and-judge (before a second place ships)

### S201-AC16 (US1, US3): the first line, with no tap

- **Given** a newcomer and a town with at least one tower
- **When** the yard finishes drawing
- **Then** "Walk up to a tower." shows at the top within 10 s (PX rule 6), after 0 taps
- Test level: e2e, timer from the scene-ready mark

### S201-AC17 (US3): the steps, in order

- **Given** each state: town loading, failed or empty; skipped; steps done; next to a clear tower, fog or neither
- **When** the next step is chosen
- **Then** reach: "Walk up to a tower." until next to one. Read, if a tower is clear: "Height is size. Colour is the wall." until it leaves a clear tower. Fog, if the town has fog: "Find a tower in fog.", then "Fog means nobody knows yet." until it leaves fog; next to fog, this line comes first. Plain: "Open the Plain view to see every tower." Opening it at any step ends the guide. No line when done, skipped, loading, failed or empty
- Test level: unit, one case per state

### S201-AC18 (US3): the line follows the player

- **Given** a newcomer in the sample town
- **When** they finish each step by the shortest route
- **Then** each new line shows within 0.5 s; no line counts steps, ticks, cheers or rewards
- Test level: e2e

### S201-AC19 (US2): Skip is 1 tap

- **Given** a guide line on screen
- **When** the player taps Skip, or tabs to it and presses Enter
- **Then** line and Skip go for good in this browser; nothing else changes
- Test level: e2e, both screens

### S201-AC20 (US2): no other key skips

- **Given** a guide line on screen and Skip not focused
- **When** the player presses E, Q, R, F, Esc, Space, Enter or an arrow key
- **Then** the guide is not skipped
- Test level: e2e

### S201-AC21 (US4): a return visit picks up

- **Given** sample-town newcomers who finished reach and read, skipped, or finished
- **When** each reloads
- **Then** the first sees the fog step's line; the others see no line and no Skip
- Test level: e2e

### S201-AC22 (US5): this browser only

- **Given** every request and storage write recorded
- **When** the guide runs and is skipped
- **Then** one storage key is written; no request carries it; an unreadable or blocked key starts at reach with no console error
- Test level: unit and e2e

### S201-AC23 (US1): few words, game voice

- **Given** every guide line
- **When** the words lint and voice test run
- **Then** each line has 9 words or fewer, no number, trade word or key letter; the guide adds 6 words or fewer to the cold-load yard
- Test level: unit, plus an e2e count of visible words

### S201-AC24 (US1, US2): taps

- **Given** a cold load
- **When** the tap script finishes the guide, then skips it from a fresh cold load
- **Then** the guide takes 1 tap or fewer beside holds; Skip takes 1 tap
- Test level: e2e with the tap script

### S201-AC25 (US1): reduced motion and screen reader

- **Given** reduced motion; a screen reader
- **When** the line changes
- **Then** it changes in place, unmoving; a polite live region says each new line once; Skip is a named button with visible focus
- Test level: e2e, reduced motion and accessibility tree

### S201-AC26 (US3): one teacher

- **Given** any state of the yard
- **When** the screen is drawn
- **Then** at most one guide line shows; no quest mark, checklist or second guide
- Test level: unit; e2e counts lines

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | S201-AC17 (no line; "Nothing here yet" speaks) |
| Unknown data | S201-AC17 (the fog step teaches fog) |
| Error or offline | S201-AC17, S201-AC22 |
| First visit and return visit | S201-AC16, S201-AC21 |
| Phone, portrait | S201-AC19, S201-AC24 |
| Reduced motion | S201-AC25 |
| Screen reader | S201-AC25 |

## Constraints

- Constitution rules 2, 6, 8 and 9. `player-experience.md` rules 5, 6, 8, 11, 14, 15, 19, 20, 26, 27.
- Budget: 35 words a screen, 0 new nouns, 0 new draws. The guide binds no key.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. No count, streak, timer, cheer or reward; no price or trade word; never asks the player back |
| **Data check** | One browser key holds steps done and the skip. Sends nothing. No new field, vendor or library |
| **Truth check** | No number shown; the fog step shows only when fog is drawn. No LLM |
| **Name check** | No new name, brand-like word or art |

**Game page fields**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk up and look |
| Real fact shown visually | Tower height, wall colour, fog (S302) |
| Identity score target (0 to 3) | 3 (taught by touch), proven by AC15 |
| Main task and taps from a cold load | The guide: 1 tap beside holds. Skip: 1 tap |
| Plain view | Yes (S301); it ends the guide |
| Key labels in game voice | "Skip"; the lines in S201-AC17 |

## Out of scope

- Practice beats, Book pages, land hand-over, doors: a later revision.
- A cart step; the Map, keys, words catalogue, Plain shell (S202 to S205).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-11 | New nouns in the first ten minutes? | 0 now; the cap returns with the beats | recommended; Faiz to confirm | Constraints |
| 2 | 2026-12-11 | "8 taps" for the practice? | Moves with the beats | recommended; Faiz to confirm | AC24 |
| 3 | 2026-12-11 | Ship now, or wait for the beats? | Now: the yard has no guide | recommended; Faiz to confirm | rev 2 |
| 4 | 2026-12-11 | Which steps? | Reach, read, fog, plain | recommended; Faiz to confirm | AC17 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-03 | First version | | seed |
| 2 | 2026-12-11 | Scoped to today's yard: guide line, Skip, return visit | Retired AC2 to AC14; added AC16 to AC26 | the spec PR |
| 3 | 2026-12-27 | S319's courtyard | AC1 retired; AC27 added | S319 |
