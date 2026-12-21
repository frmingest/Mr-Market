# S306: Hold Shift to run

| | |
|---|---|
| Spec issue | #253 |
| Area | 3D |
| Roadmap sprint | Sprint 2 |
| Written by | main session, from Faiz's message of 2026-12-14 |

## In plain words

On a desktop, holding Shift while walking makes the hero run half as fast again, 6 m/s instead of 4. Letting
go eases back to a walk. The run keeps S304's weight, and the same run clip plays faster so the feet keep pace.
The phone is unchanged. The on-screen hint is unchanged; a screen reader hears "Hold Shift to run."

## User stories

- **S306-US1.** As the owner, I want to hold Shift to run, so crossing the yard on a desktop takes less time.

## Acceptance criteria

### S306-AC1 (US1): retired in rev 2, replaced by S310-AC1 (Shift runs at 11 m/s, at once)

### S306-AC2 (US1): retired in rev 2, replaced by S310-AC1 (a run stops on the first step) and S310-AC2

### S306-AC3 (US1): retired in rev 2, replaced by S304-AC3 (above about 6 m/s the run clip holds at 2.5 times)

### S306-AC4 (US1): retired in rev 2, replaced by S310-AC9 (keys let go when they should)

### S306-AC5 (US1): the run is named without adding visible words

- **Given** the yard
- **When** it opens
- **Then** on a desktop the canvas name ends "Hold Shift to run."; the visible hint lines and the phone's canvas
  name are unchanged; the words pass the words lint
- Test level: unit (words), e2e

### S306-AC6 (US1): retired in rev 2, replaced by S310-AC11 (it feels like Aladdin)

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | Not applicable: no town read |
| Unknown data | Not applicable: no fact shown |
| Error or offline | S310-AC1 (was AC1): a failed hero model leaves the shape, which runs the same |
| First visit and return visit | Not applicable: nothing stored; every visit starts walking |
| Phone, portrait | AC5: no Shift on a phone; its speed and hint are unchanged |
| Reduced motion | S304-AC3 (was AC3): the run clip follows the player's input, as S304's walk does; S301's follow cut holds |
| Screen reader | AC5 (the hint joins the canvas name) |

## Constraints

- The speed choice is pure and tested (rule 8). No new library (rule 7). Nothing stored in the browser.
- Walking stays S301's 4 m/s; the run is the only faster speed. The mover's fixed 1/60 s step stays. S304's
  "top speed stays 4 m/s" now reads as the walk's top speed; S304 is at its word budget, so it is not edited.
- No new mesh, clip or draw: S303-AC8's caps hold unchanged.
- No visible word added (player-experience rule 20): the desktop yard already shows 51 words at cold load (45 without the guide), over the 35 budget.

## Dependencies

- **S304**: the mover's weight (AC1, AC2), clip pace (AC3) and the view hint line (AC10).
- **S301**: the mover (AC2, AC10) and its 4 m/s walk.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no reward, timer or price; running earns nothing |
| **Data check.** | No data shown, stored or sent; no new library |
| **Truth check.** | No number shown; fog still means unknown |
| **Name check.** | No new name or art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Run the hero across the yard |
| Real fact shown visually | None new |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Run: 0 taps after sign-in (hold Shift and a move key) |
| Plain view | Unchanged |
| Key labels in game voice | Desktop canvas name gains: "Hold Shift to run." On screen: none |

## Out of scope

- A run button or a run speed on the phone; a walk/run toggle (Caps Lock or a tap on Shift).
- Stamina, a run meter, or anything that counts running.
- New clips, a run sound, or a camera that pulls back while running.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-14 | How fast is a run? | 6 m/s, 1.5 times the walk: the run clip keeps pace up to 6.1 m/s | open: Faiz confirms at spec PR | AC1, AC3 |
| 2 | 2026-12-14 | Held or toggled? | Held: letting go walks again | open: Faiz confirms at spec PR | AC1 |
| 3 | 2026-12-14 | Name it in the on-screen hint? | No: the yard is over its 35 words; the canvas name says it | open: Faiz confirms at spec PR | AC5 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-14 | First version | AC1 to AC6 added | the spec PR |
| 2 | 2026-12-20 | Shift runs at Aladdin's 11 m/s, at once (S310) | AC1 to AC4, AC6 retired | S310-T1's |
