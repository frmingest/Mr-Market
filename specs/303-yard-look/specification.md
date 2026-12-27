# S303: The yard's look: a KayKit hero, a horizon, plants and a stall

| | |
|---|---|
| Spec issue | #153 |
| Area | 3D |
| Roadmap sprint | Sprint 2, ahead of the practice-yard spec |
| Written by | main session, from #153 |

## In plain words

A hooded hero replaces the capsule. Hills, plants, props and a stall dress the yard.
It is all dressing: it shows no fact and never hides a tower.

## User stories

- **S303-US1.** As the owner, I want the yard to look like a place.
- **S303-US2.** As the owner, I want dressing with no fact, so that nothing pretty reads as news about what I own.

## Words used here

| Word | Meaning |
|---|---|
| Dressing | Every model in the yard except the hero: horizon, plants, props and the stall |
| Stall corner | One group of market goods in one corner |
| Shapes | S301's capsule figure and bare yard, drawn while models load or after a load fails |

## Acceptance criteria

### S303-AC1 (US1): the hero replaces the capsule

- **Given** the signed-in yard on desktop or phone
- **When** the models have loaded
- **Then** the figure is the hooded hero, 1.6 m tall, with the capsule's spawn, collider and
  camera framing; no weapon shows; on both tiers it has an outline, and on desktop it casts the one figure shadow
- Test level: unit, e2e

### S303-AC2 (US1): the hero walks and rests

- **Given** the hero in the yard
- **When** the player moves, then stops
- **Then** a moving clip chosen by speed (walk, or run at full speed) plays while it moves, a resting clip when it
  stands; under reduced motion it rests in a still pose and the hook counts no loop
- Test level: unit (clips), e2e (loop count)

### S303-AC3 (US1): a horizon all round

- **Given** the yard
- **When** it is drawn
- **Then** hills, mountains and tree clumps stand outside the walls on all four sides, every piece at least 22 m from
  the centre; no horizon piece stands inside the walls; no haze or fog is added to the scene (fog means unknown)
- Test level: unit (dressing plan)

### S303-AC4 (US1, US2): plants and props stay low and clear

- **Given** the yard with up to 32 towers
- **When** plants and props are placed
- **Then** inside the walls no piece is taller than the wall (1.2 m) except the stall corner and one tent; none stands
  within 1 m of the tower rows, within 3 m of the spawn, or on S301's two boxes; a piece over 0.6 m wide is solid to
  the figure
- Test level: unit (dressing plan)

### S303-AC5 (US1, US2): the stall shows goods, not money

- **Given** the stall corner
- **When** it is drawn
- **Then** only named goods are placed (cloth, crates, sacks, barrels, a pallet, flags), never a coin, bar, scale or
  key; flags are blue or yellow
- Test level: unit (piece list)

### S303-AC6 (US2): dressing carries no fact

- **Given** a world answer that is sample, real, empty or failed
- **When** the yard is drawn
- **Then** the dressing is the same for all four; the Plain view shows nothing of it, and the hook only whether
  models are loading, drawn or failed
- Test level: unit, e2e

### S303-AC7 (US1): retired in rev 3, replaced by S303-AC12

### S303-AC12 (US1): models never hold the town back

- **Given** a cold load, or a model file that is slow or fails
- **When** the place opens
- **Then** the shapes draw and walk as soon as the place's code is there, in 0 taps as S301-AC13; models replace them when
  loaded; a failed file keeps that part's shapes, with no line and no page error
- Test level: e2e (held and blocked model files)

### S303-AC8 (US1): retired in rev 2, replaced by S303-AC11 (a sixth file)

### S303-AC11 (US1): within budget, six files

- **Given** the sample town and every model drawn
- **When** the scene test counts (S301-AC5)
- **Then** draws are 70 or fewer on desktop and 45 or fewer on phone, triangles 100,000 or fewer on both, and the
  first load fetches only the yard's six model files (the sixth is S314's people), 2 MB or fewer together
- Test level: headless 3D

### S303-AC9 (US2): every file is licensed and small

- **Given** the model files the yard loads
- **When** the unit tests read them
- **Then** each has its credits row and licence text, a character file is 0.6 MB or less and any other 0.9 MB or less,
  none uses compressed geometry, the colour audit passes, and the build ships only the registry's files, no licence
  texts; files nothing uses are removed
- Test level: unit, build check

### S303-AC10 [manual] (US1, US2): it reads as a place

- **Given** the sample town on the deployed app
- **When** Faiz walks the yard on his phone and desktop
- **Then** it reads as a place, the hero walks naturally, no dressing hides a tower or looks like fog, and nothing
  looks like a reward
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC6 (an empty town is dressed the same) |
| Unknown data | AC3, AC6 (no haze; fog stays the unknown look) |
| Error or offline | AC12 (model fails), AC6 (answer fails) |
| First visit and return visit | AC12 (cold load), AC11 |
| Phone, portrait | AC1, AC10, AC11 |
| Reduced motion | AC2 |
| Screen reader | Not applicable: the dressing has no words; the Plain view is unchanged (AC6) |

## Constraints

- Dressing never reads the world answer (constitution rules 1, 2; 3D standard rule 36).
- No new library: the model loader ships with `three` (rule 7). Only CC0 files already in the repository (rule 9).
- Place budget unchanged (150 and 100 draws); AC11's caps are below it.
- No new player words.

## Dependencies

- **S301**: the yard, mover, tiers and scene test. S303 changes its "simple-shape figure" in look only.
- **S302**: towers and their rows. Its AC9 caps (40 and 25) cannot hold with models: S303-T2 carries S302 rev 2,
  retiring AC9 for S303-AC11.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no reward, timer or price; the stall shows goods, never money (AC5) |
| **Data check.** | No data shown, stored or sent; no new library |
| **Truth check.** | No number shown; dressing ignores the answer (AC6); fog still means unknown |
| **Name check.** | No new name. Art is KayKit's (CC0), already in the asset register |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk the hero through the dressed yard |
| Real fact shown visually | None new: towers keep S302's facts |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Walk: 0 taps after sign-in |
| Plain view | Unchanged (AC6) |
| Key labels in game voice | None new |

## Out of scope

- Tower models, the cart, other characters.
- Sound, particles, weather.
- The practice yard's beats and Pip's Lemonade (the Sprint 2 practice-yard spec).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-11 | Which hero? | The old game's hooded rogue, unarmed | main session | AC1 |
| 2 | 2026-12-11 | Trees inside the yard? | No: tall pieces stand outside, hiding no tower or hero | main session | AC3, AC4 |
| 3 | 2026-12-11 | Stall's coins and gold bars? | Left out: money pieces read as reward (rule 6) | main session | AC5 |
| 4 | 2026-12-11 | Distance haze? | None: fog means unknown | main session | AC3 |
| 5 | 2026-12-11 | Models on phone? | Yes, inside AC11's caps; dressing casts no shadow on phone | main session | AC1, AC11 |
| 6 | 2026-12-11 | A line when a model fails? | No: no fact is lost | main session | AC7 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-11 | First version | AC1 to AC10 added | the spec PR |
| 2 | 2026-12-25 | S314 adds a sixth model file | AC8 retired; AC11 added | S314 |
| 3 | 2026-12-27 | S319's courtyard | AC7 retired; AC12 added | S319 |
