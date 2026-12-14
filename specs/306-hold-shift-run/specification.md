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

### S306-AC1 (US1): Shift raises the top speed

- **Given** the hero walking at full speed with a move key (S301's 4 m/s)
- **When** Shift is held as well, then let go while the move key stays down
- **Then** the hero reaches 6 m/s within 0.25 s; on letting go it is back to 4 m/s within 0.25 s, without
  stopping; a part-tilted stick with Shift held runs at 1.5 times its walking speed
- Test level: unit, e2e (position from the hook over one second)

### S306-AC2 (US1): a run stops and turns with weight

- **Given** the hero running at 6 m/s
- **When** every key is let go, or the wanted way changes, up to a full reversal
- **Then** it stops in 0.2 s or less, within 0.6 m of where the keys were let go; S304-AC2's turn holds as written
- **And** S301-AC10's edge cases still hold (no passing through, no sticking, at most 3 steps a frame)
- Test level: unit

### S306-AC3 (US1): feet keep pace at a run

- **Given** the hero model running at any speed up to 6 m/s
- **When** its run clip plays
- **Then** S304-AC3's pace rule holds without reaching its 2.5 times hold, so the feet do not skate
- Test level: unit

### S306-AC4 (US1): Shift alone, and leaving the window

- **Given** the yard on a desktop
- **When** Shift is held with no move key, or the window loses focus while Shift is held
- **Then** Shift alone moves nothing; Shift pressed first and a move key after runs; Shift let go while standing,
  then a move key, walks; losing focus lets go of Shift and the move keys, so the hero stops, and the next walk
  goes at 4 m/s until Shift is pressed again; Shift's own browser action is not stopped
- Test level: unit

### S306-AC5 (US1): the run is named without adding visible words

- **Given** the yard
- **When** it opens
- **Then** on a desktop the canvas name ends "Hold Shift to run."; the visible hint lines and the phone's canvas
  name are unchanged; the words pass the words lint
- Test level: unit (words), e2e

### S306-AC6 [manual] (US1): the run feels right

- **Given** the deployed app
- **When** Faiz holds Shift and runs round the yard on his desktop
- **Then** the run reads as faster but still controlled, the feet keep pace, and the camera keeps up
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | Not applicable: no town read |
| Unknown data | Not applicable: no fact shown |
| Error or offline | AC1: a failed hero model leaves the shape, which runs the same |
| First visit and return visit | Not applicable: nothing stored; every visit starts walking |
| Phone, portrait | AC5: no Shift on a phone; its speed and hint are unchanged |
| Reduced motion | AC3: the run clip follows the player's input, as S304's walk does; S301's follow cut holds |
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
