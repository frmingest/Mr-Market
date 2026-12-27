# S319: The great courtyard

| | |
|---|---|
| Spec issue | #560 |
| Area | 3D |
| Roadmap sprint | 6 |
| Written by | spec-writer, from Faiz's messages of 2026-12-27 |

## In plain words

On your computer, your town opens in Aladdin's walled courtyard, with a castle, village and country. Your towers stand in three wide rings, twice as large, and show what they show today. Your phone and the
practice town keep the small yard.

## User stories

- **S319-US1.** As the owner, I want a town as large as Aladdin's, so that it feels like a world.
- **S319-US2.** As the owner, I want everything to work as before, so that size costs no fact.
- **S319-US3.** As the owner, I want closed houses to say so, so that nothing pretends.

## Words used here

A **computer** is any device S312-AC3 does not call a phone. The **yard** is today's small one. Distances are
from the centre.

## Acceptance criteria

### S319-AC1 (US1): who gets the courtyard

- **Given** a signed-in owner
- **When** the world answer arrives
- **Then** a computer with the real town opens the courtyard, named "Courtyard" everywhere; a phone, or the sample
  town anywhere, opens the yard as today and fetches no courtyard file; until the answer and the place's code arrive, a
  computer shows "Opening the courtyard."; model files load as in today's yard; if the answer fails, the yard opens with S302-AC12's line
- Test level: unit, e2e

### S319-AC2 (US1): Aladdin's walls

- **Given** the courtyard
- **When** drawn
- **Then** a round wall 6 m high stands at radius 54, open only at the south gate, with four corner towers; the castle's
  centre is 25 m north; stones top the wall, stonework shows courses; paved cobbles reach radius 46.5; he arrives 36 m south, facing the castle, at least four towers at
  least partly in view at 1440 x 900
- Test level: unit, headless 3D

### S319-AC3 (US1): country outside

- **Given** the hero at the gate
- **When** he walks out
- **Then** a road runs to 92 m south, a lane circles the wall, a river lies east, four fields west, trees and low plants between; he can
  walk only to radius 104; trees and rocks are solid; water, fields and lane stop nobody; hills stand at
  125 to 135 m, mountains at 140 to 150 m; no haze; every load is the same
- Test level: unit, headless 3D

### S319-AC4 (US1, US2): where towers stand

- **Given** 1 to 40 companies
- **When** placed
- **Then** the first 18 take Aladdin's places in its order: eight at radius 42, six at 29, four at 17.5
- **And** the next 12 take those rings' midpoints, outer first (6, 4, 2), from nearest the gate, east before west;
  towers 27 and 28 move out to radius 34.5; two more take
  radius 42, 81 degrees from the gate; no rings touch
- **And** past 32, S302-AC11's line counts the rest; only the answer's order decides a place
- Test level: unit

### S319-AC5 (US2): every fact as before

- **Given** one answer drawn in yard and courtyard
- **When** towers are compared
- **Then** card, reach, size step, wall, unknown marks, flag, raven, ring and name plate are the same, tower and marks all
  twice the yard's size (heights 12, 8, 5, 3 m); S318's lights and S111's storm hold; S318-AC5's pairs stay
  readable on cobbles
- Test level: unit, e2e, headless 3D

### S319-AC6 (US2): helpers come along

- **Given** the courtyard
- **When** he arrives
- **Then** cart, storm bell and the four people stand within 15 m of him, cart and both advisors in view; the
  marketplace stands within 10 m of Aladdin's, 30 m east and 21 m south; each works as S101, S109, S111 and S314 say
- Test level: unit, e2e

### S319-AC7 (US2, US3): the village

- **Given** seven houses at Aladdin's places: three each side of the road, one on the east lawn
- **When** he stands within 2 m of one
- **Then** the Hall of Records is the library: S110-AC2's bookcase stands in front, facing the road, with S110's plate and panel
- **And** Town Hall, Cartographer, Weather Tower, Archive, Workshop and Mint show their name and "Closed. Nothing inside.",
  with no key, button or open door
- Test level: unit, e2e

### S319-AC8 (US2, US3): scenery is no fact

- **Given** the castle, corner towers and closed houses
- **When** drawn
- **Then** none has a flag, raven, ring, scaffold, mist or company name, or changes with the answer; house names carry no fact
- Test level: unit

### S319-AC9 (US1): nothing in the way

- **Given** 32 towers and twelve stalls
- **When** the plan is checked
- **Then** no solid things overlap (the wall counts as one with its towers); he can walk from arrival to every tower, helper and house
- Test level: unit

### S319-AC11 (US1): failure never shuts him out

- **Given** a slow or failed model file
- **When** the courtyard opens
- **Then** plain shapes stand in, he can walk, every fact shows; if the place's code fails to load or draw, the yard opens
  with "The courtyard could not open. Here is the small yard."
- Test level: e2e

### S319-AC12 (US1): budget

- **Given** 32 towers with every mark and twelve stalls, clear and in a storm
- **When** counted headless from every side, inside and outside the wall
- **Then** at most 150 draws, 200,000 triangles and 3 MB of models loaded
- Test level: headless 3D, e2e

### S319-AC13 (US2, US3): Plain view, keys, screen reader

- **Given** the Plain view, a keyboard or a screen reader
- **When** he uses the courtyard
- **Then** the Plain view is as today, without closed houses; everything works by keyboard; a closed house's line is read once
- Test level: e2e

### S319-AC14 [manual] (US1): fast enough

- **Given** the deployed courtyard on Faiz's computer
- **When** he runs the speed check twice along the courtyard's own fixed path, arrival to village
- **Then** both averages are at least 30 frames a second (target 45), and go in the performance table; below 30, scenery is
  lightened, facts stay
- Who looks: Faiz at look-and-judge

### S319-AC15 [manual] (US1, US2, US3): Faiz looks

- **Given** the deployed app on his computer
- **When** he walks from castle to road's end
- **Then** it feels as large as Aladdin, and no closed house misleads him
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC1, with S302-AC13's note |
| Unknown or stale | AC5 |
| Error or offline | AC1, AC11 |
| First, return visit | AC3; nothing stored |
| Phone | AC1 |
| Reduced motion, screen reader | None new; AC13 |

## Constraints

- Rules 2, 6 to 9. No new library; only CC0 models.
- 3D standard rule 4 changes first (#563): a computer may open a new place before a phone is measured; a phone may not.

## Dependencies

- **S317** (PR #559) and **S318** land first.
- Older specs' revisions: the plan.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: nothing earned; closed houses promise nothing. Owner's-mind test: pass |
| **Data check.** | Today's facts; nothing new stored or sent |
| **Truth check.** | No new number; unknown keeps its look |
| **Name check.** | "Royal Mint" is real, so "Mint" |

**Game page fields:** Verb and scene: walk your walled town. Real fact: each tower's, as today. Identity score
target: 2. Main task: see your towers, 0 taps.

## Out of scope

- Market Quarter (S320, #561); walk-in rooms (S321, #562); a phone courtyard.
- Aladdin's practice door, Siege Field, themed buildings, workers, standing levels, duel, returns scoreboard, AI (D-002).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-27 | Computers before a phone is measured (#563)? | Recommended: yes | open: Faiz | AC1 |
| 2 | 2026-12-27 | Towers 19 to 32? | Midpoints | this spec | AC4 |
| 3 | 2026-12-27 | Show six closed houses now? | Recommended: yes | open: Faiz | AC7 |
| 4 | 2026-12-27 | Towers twice the yard's size? Aladdin's are 15, 11, 8 m | Recommended: yes | open: Faiz | AC5 |
| 5 | 2026-12-27 | Back from a land? | S103-AC2 holds | S103 | AC10 out |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-27 | First version | AC1 to AC9, AC11 to AC15 | spec PR |
