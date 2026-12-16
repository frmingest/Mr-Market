# S310: Keyboard and mouse controls as in Aladdin

| | |
|---|---|
| Spec issue | #295 |
| Area | 3D |
| Roadmap sprint | Sprint 2 |
| Written by | main session, from Faiz's message of 2026-12-16 |

## In plain words

The hero and the view handle as in Faiz's Aladdin game (`frmingest/aladdin` at `7ced1af`): click the yard and
move the mouse to look, Esc lets go, the wheel steps in and out, and the hero starts and stops at once.
Every number below is Aladdin's.

## User stories

- **S310-US1.** As the owner, I want the hero to move as in Aladdin, so the yard feels like the game I know.
- **S310-US2.** As the owner, I want to look round with the mouse as in Aladdin, holding no button.

## Acceptance criteria

### S310-AC1 (US1): walk and run speeds, at once

- **Given** the hero standing in the open yard
- **When** a move key is held, then let go, with or without Shift
- **Then** the hero moves at 6 m/s, or 11 m/s with Shift, from the first 1/60 s step, and stops on the first
  step after the key is let go; two keys are no faster than one; the stick keeps moving at its share of the
  speed; S301-AC10 holds
- Test level: unit, e2e

### S310-AC2 (US1): turns to face its way as in Aladdin

- **Given** the hero moving
- **When** the wanted way changes, up to a full reversal
- **Then** the hero moves the new way at once, and each 1/60 s step turns its facing a fifth of the way left
  (Aladdin's rate 12 a second): within 10 degrees of a reversal after 13 steps (0.217 s); standing still it
  keeps its facing
- Test level: unit

### S310-AC3 (US2): click to capture the mouse and look

- **Given** the yard on a desktop
- **When** the player clicks the yard with the left button, then moves the mouse
- **Then** the mouse is captured (pointer lock) and every move turns the view 0.0025 radians a pixel: right
  turns the view right, down raises the camera; Esc lets go; if the browser refuses the capture, holding the
  left button and dragging does the same; the middle button no longer turns the view; a click on a HUD
  button captures nothing
- Test level: unit, e2e

### S310-AC4 (US2): look up a tower

- **Given** the view
- **When** the player tilts it as far as it goes either way
- **Then** the tilt runs from -1.4 to 1.25 radians; below 0.05 radians the camera's own height holds at 0.05
  and only its aim lifts, so from a tower's foot the player can look up it
- Test level: unit

### S310-AC5 (US2): keys and fingers still turn the view

- **Given** the yard, desktop or phone
- **When** the player holds Q, E, R or F, or drags one finger on a phone's yard
- **Then** Q turns left and E right at pi/2 radians a second, R raises and F lowers at pi/4 (rule 34); a
  finger turns it 0.3 and tilts it 0.2 degrees a pixel while the stick walks under another finger; all
  within AC4's limits; the view stays where it is left
- Test level: unit, e2e

### S310-AC6 (US2): the wheel steps in and out

- **Given** the yard
- **When** the player turns the wheel one notch, holds + or -, or pinches
- **Then** a notch moves the camera 0.8 m (closer when scrolled up), whatever the notch's size; + and - change
  the distance 1.6 times a second; a pinch scales it by the fingers' gap; always 3 to 11 m from the hero's
  head; the page does not scroll or zoom
- Test level: unit, e2e

### S310-AC7 (US1, US2): every visit starts as in Aladdin

- **Given** a fresh visit to the yard
- **When** it opens
- **Then** the camera stands behind the hero, 0.45 radians up, aimed at a point 1.5 m above its feet, with a
  60-degree view from top to bottom; it is 7 m away on a screen at least as wide as tall, and on a taller
  screen 7 m divided by width over height, at most 11 m (rule 46); it is in place on the first
  frame, with no fly-in; nothing is stored
- Test level: unit, e2e

### S310-AC8 (US1, US2): the camera follows

- **Given** the hero moving, the view turned to any angle
- **When** frames pass
- **Then** the camera eases to its place at Aladdin's rate (a share of 1 - e^(-14 t) of the gap); under reduced
  motion, or an unknown preference, it is in its place every frame (rule 31); S304-AC4 and AC9
  still hold
- Test level: unit

### S310-AC9 (US1): keys let go when they should

- **Given** keys held in the yard
- **When** the window loses focus, the tab hides, the right-click menu opens, or the mouse is captured or freed
- **Then** every key counts as let go and the hero stands; a key pressed with Ctrl, Alt or Cmd, or typed in a
  text field, moves nothing; letting a key go always counts; Shift alone moves nothing
- Test level: unit, e2e

### S310-AC10 (US2): the hint names the controls

- **Given** the yard on a desktop
- **When** it opens
- **Then** the second hint line reads "Click to look around (Q, E, R, F); Esc lets go. Scroll to come closer
  (+, -)." and passes the words lint; the phone's hint is unchanged
- Test level: unit (words), e2e

### S310-AC11 [manual] (US1, US2): it feels like Aladdin

- **Given** the deployed app
- **When** Faiz walks, runs and looks round on his desktop
- **Then** it handles as Aladdin's courtyard does
- Who looks: Faiz at look-and-judge

## Criteria this replaces

Each is retired in its own spec by the task PR that changes its code. S304: AC1,
AC2, AC5 to AC8, AC10 and AC12. S306: AC1 to AC4 and AC6. S308: AC1. S304-AC11's draw caps hold at
S310's lowest camera and furthest distance. Above about 6 m/s the run clip holds at S304-AC3's 2.5 times,
so at 11 m/s the feet slide; AC11 judges it.

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty, unknown data | Not applicable: no fact shown |
| Error or offline | AC1: a failed hero model's shape moves the same |
| First visit and return visit | AC7 |
| Phone, portrait | AC5, AC7 |
| Reduced motion | AC8 |
| Screen reader | AC10 (the hint joins the canvas name) |

## Constraints

- Mover, view and camera are pure and tested (rule 8). No new library (rule 7). Nothing stored.
- 3D standard rule 29 holds: no jump, flat ground, the thin-wall test at 11 m/s.
- S303-AC8's draw caps: 70 on desktop, 45 on phone.

## Dependencies

- **S304**: the view, phone gestures, clip pace. **S306**: Shift. **S308**: the start view it replaces.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: moving earns nothing |
| **Data check.** | None shown, stored or sent; no library |
| **Truth check.** | No number shown; fog unchanged |
| **Name check.** | No new name or art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk, run and look round the yard |
| Real fact, identity, taps, Plain view | Unchanged |
| Key labels in game voice | AC10's line |

## Out of scope

- Aladdin's Space jump: decision D-025 and 3D rule 29 say no jump in v1; changing that is a Decision issue.
- Aladdin's E to use, its touch look speed and stick run, camera collision.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-16 | Add Aladdin's Space jump? | Not here (D-025); a yes opens a Decision issue | open: Faiz, thread card | Out of scope |
| 2 | 2026-12-16 | Keep Q, E, R, F, + and -? | Yes: rule 34 needs a key path for the mouse | main session | AC5, AC6 |
| 3 | 2026-12-16 | Phone controls too? | No; the phone keeps its gestures, with the new limits | main session | AC5, AC7 |
| 4 | 2026-12-16 | S308-T1's start view (PR #294)? | Replaced by AC7; recommend closing #294 | open: Faiz decides | AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-16 | First version | AC1 to AC11 added | the spec PR |
