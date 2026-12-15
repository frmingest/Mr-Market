# S308: See the town from the yard

| | |
|---|---|
| Spec issue | #281 |
| Area | 3D |
| Roadmap sprint | Sprint 2 |
| Written by | main session, from Faiz's message of 2026-12-15 and S307's player check |

## In plain words

The yard opens looking out over the town, so the towers are in view from the first second. Fog haze thins toward
its top, so a keep behind it shows through. A rotted keep's broken top also leans, so it reads as broken from far
off, not only as a gap. Nothing new is shown and nothing is stored.

## User stories

- **S308-US1.** As the owner, I want to see my towers the moment I arrive, so the guide's "Walk up to a tower" points
  at something I can see.
- **S308-US2.** As the owner, I want fog to stay in its place without hiding the keeps behind it, so an unknown never
  covers what I do know.
- **S308-US3.** As the owner, I want a rotted keep to look broken from across the yard, so I can tell it from a timber
  keep without walking up.

## Words used here

| Word | Meaning |
|---|---|
| Start view | The view's turn, tilt and distance when a visit opens (S304) |
| Front row | The tower row nearest the spawn |
| Haze | S302's see-through box for a fog tower, 1.8 m wide and 3 m tall |
| Crown | A keep's band and battlements (S307) |

## Acceptance criteria

### S308-AC1 (US1): the start view looks out over the town

- **Given** a fresh visit to the yard on a wide screen (width over height 1 or more) or a tall one (under 1)
- **When** it opens
- **Then** the view stands behind the hero (turn 0) at S304's lowest tilt, 20 degrees above the ground; its distance
  is 1.2 times S301's fit distance on a wide screen and 0.7 times on a tall one; the hero's feet are at the frame's centre
- **And** the front-row tower place nearest the spawn's line (x 1.4 m, z -8.6 m in S302's layout) shows a 6 m keep
  whole: its foot and its top both sit between 2 % and 98 % of the frame's height, at 1440 by 900 and at 390 by 844;
  nothing is stored, and the player can still tilt, turn and zoom as S304 lets them
- **And** this replaces S304-AC8's start view (50 degrees, fit distance)
- Test level: unit, e2e

### S308-AC2 (US2): haze thins toward its top

- **Given** a fog tower
- **When** the yard draws its haze
- **Then** the haze box's own shade is 0.55 opaque at the ground and thins evenly to 0.15 at its 3 m top; its size,
  place, colour and collider are unchanged and it is still never a keep
- Test level: unit

### S308-AC3 (US3): a broken crown leans

- **Given** a keep whose wall word gives a broken crown (rotted)
- **When** its crown is drawn
- **Then** the band and its three battlements lean 8 degrees, the west side high, so the tilt shows from the south;
  its highest point is still the size height and every part stays inside the 1.6 m footprint; the shaft, plinth and
  door stay upright; whole, gapped and flat crowns stay level
- Test level: unit

### S308-AC4 (US1, US2, US3): no new draws

- **Given** the 30-tower sample town
- **When** the yard is counted headless with the new start view
- **Then** towers still take at most seven draws, and the yard stays under S303-AC8's caps (70 draws desktop, 45
  phone, 100,000 triangles)
- Test level: unit, e2e

### S308-AC5 [manual] (US1, US2, US3): Faiz looks

- **Given** the deployed app on his desktop and his phone
- **When** Faiz opens the yard and walks to the towers
- **Then** he sees towers at once, fog still reads as unknown, keeps behind fog show, and a rotted keep reads as
  broken from the spawn
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | AC1: the same start view over an empty yard; AC4 |
| Unknown data | AC2: fog stays haze in its place, still never a keep |
| Error or offline | Not applicable: no file is loaded; a failed world answer draws no towers, as now |
| First visit and return visit | AC1: every visit opens with the same start view; nothing stored |
| Phone, portrait | AC1 (tall screen distance), AC4 (phone caps) |
| Reduced motion | Not applicable: nothing new moves; the lean is fixed |
| Screen reader | Not applicable: no words change; the Plain view is unchanged |

## Constraints

- Shapes, the start view and the haze shade are pure and tested (rule 8). No new library or model file (rule 7).
- Shape never flatters (3D 36): every rotted keep leans the same, whatever its size.
- Unknown stays in its place (rule 2): fog keeps its row, size and colour; only its top thins.
- No visible word added: the yard is already over its word budget.

## Dependencies

- **S307**: keeps and crowns. **S304**: the view and its limits. **S302**: fog haze. **S303**: draw caps (AC8).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no reward, timer or price; the start view points at the town, not at any tower |
| **Data check.** | Shows the size and wall words already shown. Stores and sends nothing; no new library |
| **Truth check.** | No number shown. Unknown stays haze in its place |
| **Name check.** | No new name. Shapes are made in code, no outside art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Arrive and see the town |
| Real fact shown visually | Wall word, now also by a leaning crown |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Look: 0 taps after sign-in |
| Plain view | Unchanged |
| Key labels in game voice | None |

## Out of scope

- Moving the spawn, the towers or the cart; changing S301's 50-degree follow framing when no view is given.
- A camera fly-in or any motion at arrival (S304-AC9: the view never glides).
- Changing what size or wall words mean, or the battlement counts S307 gives.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-15 | Lower the start view, or move the towers or spawn closer? | Lower the start view to 20 degrees, a little further out: towers, cart and guide stay put; the player can tilt back up | open: Faiz confirms at spec PR | AC1 |
| 2 | 2026-12-15 | Fog hides keeps: thin its top, shorten it, or move fog to the back rows? | Thin its top: fog keeps its 3 m and its row, so unknown is never moved out of sight | open: Faiz confirms at spec PR | AC2 |
| 3 | 2026-12-15 | Gapped versus broken: change the battlement counts, or make broken lean? | Lean: a tilt reads from far off, and S307's counts stay | open: Faiz confirms at spec PR | AC3 |
| 4 | 2026-12-15 | On a tall phone screen the start camera stands behind the yard wall | Start at 0.7 of the fit distance there, so the wall stays at the frame's foot; a wide screen starts at 1.2 | open: Faiz confirms at spec PR | AC1 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-15 | First version | AC1 to AC5 added | the spec PR |
