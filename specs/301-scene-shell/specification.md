# S301: An empty world to walk in, with its tiers and budgets

| | |
|---|---|
| Spec issue | #30 |
| Area | 3D |
| Roadmap sprint | Sprint 1 |
| Written by | spec-writer |

## In plain words

After sign-in, Faiz walks the practice yard. CI stops heavy places; without 3D, a plain page opens.

## User stories

- **S301-US1.** As the owner on my phone, I want smooth walking, so the base feels good.
- **S301-US2.** As the owner, I want CI to limit each place's drawing, so the world never grows heavy.
- **S301-US3.** As a player without 3D, with a screen reader or reduced motion, I want a way in, so I am never stuck.
- **S301-US4.** As a tester, I want the world's counts, for exact checks.

## Words used here

| Word | Meaning |
|---|---|
| Yard | A flat 40 m square, an edge wall, two plain boxes, one simple-shape figure and S302's towers |
| Mover | 4 m/s; fixed 1/60 s step, at most 3 per drawn frame (3D standard rule 29) |

## Acceptance criteria

### S301-AC1 (US1): signed in, the root opens the yard

- **Given** the signed-in demo stack (S601, S901's test passphrase), cold
- **When** the root address opens
- **Then** with 0 taps the hook reports ready and draws above 0, "Practice yard" shows, and "hello" is gone
- Test level: e2e

### S301-AC2 (US1): moving

- **Given** the figure in the yard, desktop or touch phone
- **When** the player holds a move key or drags the stick past its 12 % dead zone (rule 34)
- **Then** the figure walks; the camera follows, keeping it in view in portrait (rule 46)
- Test level: unit, e2e (position from the hook)

### S301-AC10 (US1): the mover's edge cases

- **Given** the mover
- **When** it hits a corner, a 0.4 m wall at 11 m/s, or one 0.5 s frame
- **Then** it never passes through or sticks, slides along, and runs at most 3 steps that frame
- Test level: unit

### S301-AC3 (US1): two tiers and a step down

- **Given** a device
- **When** the game starts
- **Then** only a coarse main pointer gives the phone tier; a fine-pointer touch laptop gets desktop (rule 7)
- **And** each tier's settings follow rule 8
- **And** quality steps down one (rule 7's auto-downshift; tier name unchanged; desktop: full, lower resolution, no shadow map; phone: full, lower resolution) after 3 s averaging over 33 ms, and up one after 10 s under 25 ms; the plan sets resolutions; a pure, unit-tested function of frame times; off in e2e; headless never judges frame time
- Test level: unit, e2e (phone)

### S301-AC4 (US2): budgets and Plain views

- **Given** the place registry and the budget file
- **When** the registry test runs
- **Then** the yard is registered; a place without both tiers' draw, triangle and byte limits and a Plain view fails; other entries are well-formed; the Book's is zeros, unregistered
- Test level: unit

### S301-AC5 (US2): CI counts draws against the budget

- **Given** a built game
- **When** the scene test opens the yard headless (desktop by default, phone at 390 px)
- **Then** that tier's draws, triangles and limits go in the run summary; above 1.5 times the budget fails
- **And** 1.0 times is one named per-place setting, changed only with AC9's numbers (D-036)
- Test level: headless 3D

### S301-AC6 (US2): the script budget

- **Given** a production build
- **When** CI measures the game page's compressed script
- **Then** it is 500 KB gzip or less (rule 5), replacing S001's interim 80 kB check; the plan may set lower from a measurement, never higher
- Test level: CI size gate

### S301-AC7 (US3): no 3D, still a way in; access

- **Given** WebGL off, or a forced error before ready on two starts
- **When** the game page opens
- **Then** the Plain page shows "Practice yard" and "Nothing here yet" (towers: S302-AC8), with no console error
- **And** the canvas names the place and how to move; a polite live region says the name once
- **And** with labels off (rule 50) the name plate hides; the canvas still names the place
- **And** under reduced motion active loops are 0 and no fade runs; no audio context is created
- Test level: e2e (no-WebGL project included)

### S301-AC11 (US3): the Plain view from the yard

- **Given** any player in the yard
- **When** they press V (or tap the visible "Plain view" button), then do it again
- **Then** the Plain view opens ("Practice yard", "Nothing here yet"; towers: S302-AC8), then the yard returns; both input paths tested; one control in both views (rule 37; player-experience rule 32)
- Test level: e2e (desktop and phone)

### S301-AC8 (US4): the test hook

- **Given** a development or e2e build
- **When** a test reads the hook
- **Then** it reports ready, stats (draws, triangles), place, the figure's position and active loops, holds no fact and refuses writes; production bundles hold no hook
- Test level: unit, e2e, bundle check

### S301-AC12 (US2): the developer view

- **Given** any build, production included
- **When** the player presses P, or adds `?debug` to the address on a phone
- **Then** draw calls, triangles and frames per second show, from the 3D library's own counts (nothing beyond three and fiber); never a fact
- Test level: unit, e2e

### S301-AC9 [manual] (US1, US2): real devices

- **Given** the deployed yard
- **When** Faiz compares the developer view's draw count on a real graphics card, then does the one-hour check (D-027) on the reference phone
- **Then** the count is within 5 % of headless; the phone holds 30 fps or more (target 45), stays cool, and outlines show on the figure only; both numbers go in this folder's evidence
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty; unknown; return visit | AC1, AC7, AC11; facts: S302 |
| Error; reduced motion; screen reader; labels off | AC7 |
| Phone, portrait | 390 x 844, landscape untested: AC2, AC3, AC5, AC9 |

## Constraints

- **Dependencies:** S901 (sign-in), S601 (demo stack, scene and no-WebGL runs), S001 (replaced page).
- No physics engine, no jump (D-025); the world's page stays 300 lines or fewer (rule 40).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no facts, rewards or timers. Owner's-mind test: pass |
| **Data check.** | Shows, stores, sends nothing; adds `three` and `@react-three/fiber` (MIT, stack, see nothing; rule 7) |
| **Truth check.** | No facts; developer counts only |
| **Name check.** | Key labels below pass the banned-word lint. No art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Arrive and walk: the yard |
| Real fact shown visually | None yet |
| Identity score target (0 to 3) | 0: a shell (clarification 4) |
| Main task and taps from a cold load | Walk: 0 taps after sign-in |
| Plain view | AC7, AC11 |
| Key labels in game voice | "Practice yard"; "Nothing here yet"; "Plain view"; "Walk with the arrow keys or the stick." |

## Out of scope

- Drawing S402's sample town: S302.
- Moves between places; WebGL lost mid-session.
- The yard's look and practice (Sprint 2); model, sound, picture files.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-06 | Reference phone? | D-027: "your own phone"; project chat says iPhone 17 Pro | open: Faiz confirms at spec PR | AC9 |
| 2 | 2026-12-06 | Book: panel or room? | A panel; no 3D budget | open: Faiz confirms at spec PR | AC4 |
| 3 | 2026-12-06 | Walking here? | Yes; Sprint 1 walks | open: Faiz confirms at spec PR | AC2, AC10 |
| 4 | 2026-12-06 | Shell below ladder 2 in Sprint 1? | Yes; Sprint 2's yard reaches 2 | open: Faiz confirms at spec PR | Game page |
| 5 | 2026-12-06 | Yard size, speed, step up, live developer view, keys? | 40 m; 4 m/s; 10 s under 25 ms; yes; Plain view V; P exempt from player-experience rule 14, like `?debug` | open: Faiz confirms at spec PR | Words, AC3, AC11, AC12 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-06 | First version, clarify included | AC1 to AC12 added | the spec PR |
| 2 | 2026-12-09 | Pointers to S302 | none | S302's |
