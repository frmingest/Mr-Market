# S302: The world's towers drawn, and Practice when the town is made up

| | |
|---|---|
| Spec issue | #96 |
| Area | 3D |
| Roadmap sprint | Sprint 1 |
| Written by | main session, from #96; S301 is at its word limit, so its rev 2 only points here |

## In plain words

After sign-in, the yard draws one simple tower per company from the world answer (S401): height says size,
colour says wall, unknowns stand in fog. When the town is made up, "Practice" stays on screen, so Faiz never
mistakes the sample town for his holdings.

## User stories

- **S302-US1.** As the owner, I want to see each company as a tower, so the world shows what I hold.
- **S302-US2.** As the owner, I want "Practice" on screen whenever the numbers are made up, so I never confuse them with mine.
- **S302-US3.** As a player without 3D or with a screen reader, I want the same towers as plain lines, so I miss nothing.

## Words used here

| Word | Meaning |
|---|---|
| World answer | S401's one response: mode, as-of, note and one tower per company (size, wall, mood, reasons) |
| Tower | One simple shape per company in the yard |
| Size step | S401's size class: great, medium, small, tiny, or unknown |
| Wall look | One plain look per S401 wall state: basalt, granite, brick, timber, rotted, unsurveyed, not applicable |
| Fog | The look of an unknown: mist, scaffold or cloud on a keep (S313), never a guessed height or wall |

## Acceptance criteria

### S302-AC1 (US1): retired in rev 4, replaced by S302-AC11

### S302-AC11 (US1): one tower per company

- **Given** the signed-in demo stack and a world answer with N towers (the sample town: 30)
- **When** the yard or the courtyard opens
- **Then** the hook reports N towers drawn and still holds no fact (a count is not one; S301-AC8); the yard's ground, walls, boxes and
  figure are unchanged
- **And** above 32 towers, the yard or the courtyard draws the first 32 in the answer's order and one plain line says how many more
  are in the Plain view
- Test level: e2e

### S302-AC2 (US1): size is height, in order

- **Given** towers at each size step
- **When** they are drawn
- **Then** great is taller than medium, medium than small, small than tiny; equal steps are equal heights; no
  height is computed from an amount in the browser (S401-AC4's lint, from S401-T7)
- Test level: unit

### S302-AC3 (US1): retired in rev 3, replaced by S313-AC4

### S302-AC4 (US1): retired in rev 3, replaced by S313-AC1 to S313-AC3 and S313-AC6

### S302-AC5 (US2): Practice while made up

- **Given** a world answer with mode `sample`
- **When** the yard or the Plain view is open, on desktop or phone
- **Then** "Practice" is on screen at all times and the canvas name says it; with mode `real` it never shows
- Test level: e2e (both modes)

### S302-AC6 (US1): retired in rev 4, replaced by S302-AC12

### S302-AC12 (US1): waiting for, or losing, the world answer

- **Given** the answer is pending, fails, takes over 10 s, or the session ends
- **When** the yard or the courtyard opens
- **Then** while pending, a phone walks the yard with no tower or "Practice"; a computer shows S319-AC1's line; a failure or timeout retries once, then
  the yard and the Plain view show one plain line, "The town could not be fetched"; an ended session goes to sign-in
  (S901); no tower from an older answer is drawn
- Test level: e2e

### S302-AC7 (US1): retired in rev 4, replaced by S302-AC13

### S302-AC13 (US1): empty town

- **Given** a world answer with no towers (S401-AC8)
- **When** the yard or the courtyard opens
- **Then** no towers stand and the answer's note shows as one plain line
- Test level: e2e

### S302-AC8 (US3): retired in rev 5, replaced by AC14

### S302-AC14 (US3): towers in the Plain view

- **Given** any world answer
- **When** the Plain view opens (S301-AC15) or WebGL is off (S301-AC14)
- **Then** one line per tower: company, size step, wall and its reason, in the answer's order; unknowns say
  "unknown" with the reason; "Practice" heads the list in sample mode; with no towers, S301's "Nothing here yet"
  stays, with the answer's note
- **And** in the real town each tower's line also has its business, as a button (S323-AC6, AC12)
- Test level: e2e

### S302-AC9 (US1): retired in rev 2, replaced by S303-AC8 (the yard with its models)

### S302-AC10 [manual] (US1): it reads as a town

- **Given** the sample town drawn on the deployed app
- **When** Faiz walks it on his phone
- **Then** he can tell sizes apart, wall states apart and an unknown from a known tower, and "Practice" never leaves the screen
  (S402-AC8)
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC13 |
| Unknown data | S313-AC1 to AC4; AC14 |
| Error or offline; signed out | AC12 |
| First visit and return visit | AC11 (S401-AC6's 304 draws the same towers) |
| Phone, portrait | AC5, AC10 |
| Reduced motion | Nothing moves (S301-AC14) |
| Screen reader | AC5, AC14 |

## Constraints

- The browser judges nothing: size step, wall and reasons come from the answer (constitution rules 1 and 2; S401-AC4).
- The yard's budget is unchanged (S301-AC5); no model, sound or picture files.
- Mood is not drawn: Mr Market's cart owns it (S101).

## Dependencies

- **S401**: the world address (S401-T5, #112) and its generated types (S401-T6, #114); S401-T7's lint guards AC2.
- **S402**: the sample town, mode `sample` and its browser copy (S402-T4). **S901**: the session. **S601**: the demo stack.
- **S301**: rev 2 adds S302's towers to the yard's word line and points its Plain view at S302-AC14.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: towers show what is held, never a price move, a timer or a reward |
| **Data check.** | Shows the answer's names, size steps, walls and reasons; stores and sends nothing; no new library |
| **Truth check.** | Every look comes from the answer's tested classes; unknown is fog with its reason |
| **Name check.** | Names come from the made-up name list in sample mode; "Practice" passes the banned-word lint. No art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Walk among towers in the yard |
| Real fact shown visually | Size step and wall state per company |
| Identity score target (0 to 3) | 1: a shape per company, no character yet |
| Main task and taps from a cold load | Look at the towers: 0 taps after sign-in |
| Plain view | AC14 |
| Key labels in game voice | "Practice"; "The town could not be fetched"; size and wall names as S401 writes them |

## Out of scope

- Mood, worth range and price on the tower (S101 and later specs).
- Lands, doors or moving between places (Sprint 4 and S2xx).
- Models, textures, sound; name plates on towers.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-09 | Revise S301 or a second spec? | Second spec: S301 is at 1,498 of 1,500 words | main session | all |
| 2 | 2026-12-09 | Where do the towers stand? | In the yard, past the two boxes, until Sprint 4's lands; a town place would need a decision against D-001 | Faiz, decision card in the project thread | AC1, words |
| 3 | 2026-12-09 | Is fog a fixed-height grey haze? | Yes, 3 m, so unknown never looks like a size | open: Faiz confirms at spec PR | AC4 |
| 4 | 2026-12-09 | Known size, unsurveyed wall? | Fog wins; the Plain view still says the size | open: Faiz confirms at spec PR | AC2, AC4 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-09 | First version | AC1 to AC10 added | the spec PR |
| 2 | 2026-12-11 | Models raise the draw count (S303) | AC9 retired | S303-T2's |
| 3 | 2026-12-23 | An unknown shows on its own part of a tower, no more haze box (S313) | AC3, AC4 retired | S313-T1's |
| 4 | 2026-12-27 | S319's courtyard | AC1, AC6, AC7 retired; AC11, AC12, AC13 added | S319 |
| 5 | 2026-12-27 | The tower's line gains its business (S323) | AC8 retired; AC14 added | the code PR |
