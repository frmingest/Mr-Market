# S309: A yard that looks lived in

| | |
|---|---|
| Spec issue | #292 |
| Area | 3D |
| Roadmap sprint | Sprint 2 |
| Written by | main session, from Faiz's message of 2026-12-16 |

## In plain words

The yard stops looking like a flat green floor under a blank sky. A blue sky arches overhead with a warm sun. Grass
tufts and pebbles dot the open ground, never on the path. S301's two plain tan boxes become piles of crates, barrels
and sacks. Nothing new is shown or stored.

## User stories

- **S309-US1.** As the owner, I want the yard to feel like a place outdoors, so walking it is a pleasure and not a test scene.
- **S309-US2.** As the owner, I want the open ground to have life in it, so distance and speed read as I walk.
- **S309-US3.** As the owner, I want the two blocks in the yard to be things a yard would hold, so nothing looks unfinished.

## Words used here

| Word | Meaning |
|---|---|
| Sky dome | A ball drawn from the inside round the whole yard, coloured by height |
| Scatter | Small grass tufts and pebbles on the open ground, all walk-through |
| Cargo pile | Crates, barrels and sacks standing on one of S301's two box footprints |
| Clear zones | The path, the spawn, the cart, the tower rows, every solid piece and the wall, plus a margin |

## Acceptance criteria

### S309-AC7 (US1): retired in rev 4, replaced by S309-AC8

### S309-AC8 (US1): a sky overhead and a warm sun

- **Given** the yard or the courtyard, on either tier
- **When** it draws
- **Then** a sky dome surrounds it, pale at and below the horizon and deepening straight overhead, shade rising with
  height only; it is unlit, hides nothing and casts or takes no shadow
- **And** by day the sky is blue, and the sun is warm white at intensity 1.5 from S301's direction; at other hours S318
  gives the light
- **And** neither changes with the town or the cart's mood, and there is no cloud (a cloud is Mr Market's gloomy sign)
- Test level: unit

### S309-AC2 (US2): grass and pebbles on the open ground

- **Given** the yard
- **When** it draws
- **Then** between 60 and 160 grass tufts and pebbles stand in clumps over the open ground, placed by a fixed rule,
  so every load and every town draws the same ground
- **And** none stands in a clear zone: on the path or within 1.6 m of its middle line, within 3.5 m of the spawn, within
  0.8 m of the cart, S301's two boxes or a solid dressing piece, within 1.4 m of the 32-tower rows, or within 1.4 m of
  the wall's inner face
- **And** each is at most 0.6 m wide and 1.1 m tall, the figure walks through it, and it casts no shadow
- Test level: unit

### S309-AC6 (US3): the two boxes become cargo piles

- **Given** S301's two boxes (4 by 2.5 m north-west of the spawn since S112, 3 by 5 m to its east)
- **When** the props file has loaded
- **Then** each box is drawn as a pile of crates, barrels and sacks from the props file, every piece wholly inside the box's
  footprint and at most 2 m tall; the box itself is no longer drawn
- **And** the box's collider is its footprint, so the figure stops where the pile ends
- **And** while the file loads, or if it fails, the plain box draws in its place, as today
- Test level: unit, e2e

### S309-AC4 (US1, US2, US3): inside the caps

- **Given** the 30-tower sample town
- **When** the yard is counted headless from every side
- **Then** it stays under S303-AC8's caps: 70 draws desktop, 45 phone, 100,000 triangles
- Test level: e2e

### S309-AC5 [manual] (US1, US2, US3): Faiz looks

- **Given** the deployed app on his desktop and his phone
- **When** Faiz walks the yard
- **Then** the sky reads as sky, the grass does not hide the path or crowd the towers, and the piles read as cargo
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | AC2: the scatter stays out of the full 32-tower rows, so it is the same with none |
| Unknown data | Not applicable: nothing here shows a fact; fog towers are unchanged |
| Error or offline | AC3: the plain boxes draw while the file loads or after it fails; AC8 and AC2 need no new file |
| First visit and return visit | AC8, AC2: the same sky at the same hour, the same ground every load; nothing stored |
| Phone, portrait | AC4 (phone caps); the same dressing on both tiers |
| Reduced motion | Not applicable: nothing new moves |
| Screen reader | Not applicable: no words change; the Plain view is unchanged |

## Constraints

- Placement rules and the sky's shade are pure and tested (rule 8). No new library or model file (rule 7).
- Every piece comes from a file the yard already loads and that passed the colour audit (3D 10 to 14).
- Scatter casts no shadow (3D 9); repeated pieces draw in a batch (3D 21).
- The sky never carries a fact or a mood (rule 2, rule 6): fixed colours, no clouds, no change with prices.
- No visible word added.

## Dependencies

- **S303**: dressing, its batches and its caps (AC8). **S307**: ground tones and path. **S301**: the two boxes.
- **S308** works on the start view, haze and crowns: different files, no order between them.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no reward, timer, price or call to act; dressing only |
| **Data check.** | Shows no fact. Stores and sends nothing; no new library or file |
| **Truth check.** | No number shown. Unknown is untouched; the sky never changes with the town |
| **Name check.** | No new name. Pieces are KayKit CC0 already in the repo |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk an outdoor yard |
| Real fact shown visually | None (dressing) |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Look: 0 taps after sign-in |
| Plain view | Unchanged |
| Key labels in game voice | None |

## Out of scope

- Clouds, birds, people or anything that moves; weather. The hours of the day: S318.
- Moving or resizing S301's boxes, the towers, the cart or the path.
- Distance fog: fog means unknown in this game.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-16 | Remove S301's two boxes, or dress them? | Dress them as cargo piles: the colliders and walking stay as they are | open: Faiz confirms at spec PR | AC3 |
| 2 | 2026-12-16 | Clouds in the sky? | No: a grey cloud is the gloomy cart's sign, and a still white cloud could read as fog | open: Faiz confirms at spec PR | AC1 |
| 3 | 2026-12-16 | Fewer tufts on the phone? | No: the batch costs the same draws on both tiers, and the triangles are small (about 4,000) | open: Faiz confirms at spec PR | AC2, AC4 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-16 | First version | AC1 to AC5 added | the spec PR |
| 2 | 2026-12-25 | S112 drew the north box back from z = -7.5 to -7, off two towers' rings | AC3 retired, AC6 added | S112's code PR |
| 3 | 2026-12-27 | S318's light follows the hour, so the sky is no longer the same at every one | AC1 retired, AC7 added | S318's code PR |
| 4 | 2026-12-27 | S319: the courtyard has the same sky and sun | AC7 retired; AC8 added | S319 |
