# S307: Towers that look like towers

| | |
|---|---|
| Spec issue | #265 |
| Area | 3D |
| Roadmap sprint | Sprint 2 |
| Written by | main session, from Faiz's message of 2026-12-15 |

## In plain words

Each known tower becomes a small stone keep: a plinth, a shaft, battlements and a door. Height still says size
and colour still says the wall. The battlements say the wall a second way, by shape. Fog stays plain haze. The yard
wall gets stones along its top, and the ground gets grass patches and a path.

## User stories

- **S307-US1.** As the owner, I want my towers and yard to look like a castle town, so the game feels like a place.
- **S307-US2.** As the owner, I want a tower's shape to say its walls too, so I can read them without telling colours apart.

## Words used here

| Word | Meaning |
|---|---|
| Keep | How a known tower is drawn: plinth, shaft, crown band, battlements and door |
| Battlements | The blocks on top of the crown band |
| Haze | S302's see-through box for a fog tower |

## Acceptance criteria

### S307-AC1 (US1): a known tower is a keep

- **Given** a tower with a known size word and a known wall word
- **When** the yard draws it
- **Then** it is a keep: a stone plinth, a shaft in the wall colour, a crown band in the wall colour, and a dark door
  on its south face, toward the spawn; its highest point stands at S302's size height (great 6 m, medium 4, small
  2.5, tiny 1.5) for every battlement kind, a flat top's band rising to it; every part stays inside the 1.6 m footprint; its place, collider and Plain view are unchanged
- Test level: unit

### S307-AC2 (US2): battlements say the wall word

- **Given** a keep
- **When** its battlements are drawn
- **Then** basalt, granite and brick keeps have all eight; timber has six, with the east and west middles missing;
  rotted has three, the north-west, south-east and south-west corners; not applicable has none, a flat
  top; the same word always gives the same battlements
- Test level: unit

### S307-AC3 (US1, US2): fog is never a keep

- **Given** a tower with an unknown size or wall word
- **When** the yard draws it
- **Then** it stays S302's see-through haze, 1.8 m wide and 3 m tall, with no plinth, door, band or battlements
- Test level: unit

### S307-AC4 (US1): keeps cost draws per part, not per tower

- **Given** any town of up to 32 towers
- **When** the towers are drawn
- **Then** they take at most seven draws (shafts, bases, one crown per battlement kind in use, flat included,
  and haze); a tower whose wall word changes takes its new crown and colour on the next answer; with the 30-tower
  sample town the yard stays under S303-AC8's caps (70 draws desktop, 45 phone, 100,000 triangles), counted headless
- Test level: unit, e2e

### S307-AC5 (US1): the ground has patches and a path

- **Given** the yard
- **When** the ground is drawn
- **Then** it shows two grass tones in soft patches about 4 m across, and a packed-earth path 1.6 m wide from 2 m
  south of the spawn straight north to z = -7.4, just short of the first tower row; it is the same on every load and for every town; it is
  one draw and carries no fact
- Test level: unit

### S307-AC6 (US1): stones along the wall top

- **Given** the yard's four walls
- **When** they are drawn
- **Then** the walls are stone-coloured and a row of stones stands along their top, 1.0 to 1.4 m apart, one on
  each corner; it is one draw; the walls' height for colliders and the camera stays 1.2 m
- Test level: unit

### S307-AC7 [manual] (US1, US2): Faiz looks

- **Given** the deployed app on his desktop and his phone
- **When** Faiz walks to the towers
- **Then** keeps read as towers, a rotted or timber keep reads as weaker by its top as well as its colour, fog still
  reads as unknown, and the path does not read as an order
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (no towers) | AC4: no tower draws; ground and wall as AC5, AC6 |
| Unknown data | AC3: fog stays haze, never a keep |
| Error or offline | Not applicable: no file is loaded; a failed world answer draws no towers, as now |
| First visit and return visit | AC5: the same ground every load |
| Phone, portrait | AC4 (phone caps); shadows stay desktop-only, as S303 |
| Reduced motion | Not applicable: nothing moves |
| Screen reader | Not applicable: no words change; the Plain view is unchanged (AC1) |

## Constraints

- Shapes and places are pure and tested (rule 8). No new library or model file (rule 7). Colours are tokens (3D 17).
- Shape never flatters (3D 36): every known tower with one wall word gets the same keep, whatever its size.
- No colour alone (3D 20): the battlements carry the wall word too.
- No visible word added: the yard is already over its word budget.

## Dependencies

- **S302**: size heights, wall looks, fog haze and footprints. **S303**: draw caps (AC8). **S301**: yard plan and walls.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no reward, timer or price; a keep earns nothing and changes only when the stored wall word does |
| **Data check.** | Shows the size and wall words S302 already shows. Stores and sends nothing; no new library |
| **Truth check.** | No number shown. Unknown stays haze, never a keep |
| **Name check.** | No new name. Shapes are plain boxes made in code, no outside art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk among the keeps |
| Real fact shown visually | Wall word, now by battlements as well as colour |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Look: 0 taps after sign-in |
| Plain view | Unchanged |
| Key labels in game voice | None |

## Out of scope

- Name plates, knocking, or anything the door does (S107 owns walking up to a tower).
- Windows, flags, ivy, moats, or a model file per tower.
- Changing what size or wall words mean, or where towers stand.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-15 | Should battlements carry the wall word, or be the same on every keep? | Carry it: shape plus colour, so no one reads by colour alone | open: Faiz confirms at spec PR | AC2 |
| 2 | 2026-12-15 | A path from the spawn to the towers: does it read as an order? | No: it is ground, like a trodden track; Faiz judges at AC7 | open: Faiz confirms at spec PR | AC5, AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-15 | First version | AC1 to AC7 added | the spec PR |
