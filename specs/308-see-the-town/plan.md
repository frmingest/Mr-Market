# S308 plan: See the town from the yard

| | |
|---|---|
| Spec | `specs/308-see-the-town/specification.md`, rev 1 |
| Spec issue | #281 |

## In plain words

Three small changes, one task each. The view a visit starts with becomes a pure function of the screen's shape:
20 degrees, a little further out on a wide screen and closer on a tall one. The fog haze gets a shade per corner,
see-through at the top. The broken crown's shape is built leaning, and a pure function says how far to lower and
centre it so it keeps its height and footprint. No new draw, file, library or word.

Biggest risk: the lower start view shows more of the yard, so more draws. A throwaway local prototype (not in git)
counted about 39 desktop and 36 phone draws headless (unverified) with the sample town at arrival, against 70 and 45; T1's e2e
measures it. Undo: revert the task PR; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `engine/camera/view.ts`: `startView(aspect)` gives `{ yaw: 0, pitch: START_PITCH (20), zoom: aspect >= 1 ? 1.2 : 0.7 }`; a bad aspect counts as wide. `newView` and `resetView` take the aspect. `world/hookBridge.ts` `resetShared()` passes `window.innerWidth / innerHeight` once per visit; turning the phone mid-visit changes nothing (S304-AC9: no glide). `cameraFit.ts`'s `PITCH_DEG` (50) stays S301's framing when no view is given | Lower `PITCH_DEG` for everything; move towers or spawn; a fly-in at arrival | Smallest change; nothing else moves; S304's limits (20 to 70, 0.6 to 1.6) already hold both start values | C8, 3D 6, 46 |
| 2 | A pure `frameShare(aspect, view, point)` in `cameraFit.ts` (or its test) projects a world point to the frame's height share with the same offset, 50-degree field of view and look-at the camera uses, so AC1's "foot to top in frame" is a unit test at 1440 by 900 and 390 by 844. The test checks the foot and the top of a 6 m keep at x = 1.4, z = -8.6 (both between 0.02 and 0.98) and the hero's feet at 0.5. A throwaway prototype, not in git, put the top near 0.95 on desktop and 0.9 on phone; T1's test is the evidence | Only an e2e screenshot | Exact and fast; the e2e checks the hook's start view | C8 |
| 3 | `world/towerShape.ts`: `hazeAlpha(share)` gives 0.55 at share 0 falling evenly to 0.15 at share 1, clamped. `world/Towers.tsx` builds the haze box with an RGBA vertex colour from it (three turns on vertex alpha for a four-wide colour), material opacity 1, still `depthWrite` off and drawn after the solid parts. `hazeGeometry()` is exported so a unit test checks its colour is four-wide and its alpha follows `hazeAlpha` at the foot and the top. The geometry is built once and the batch keyed by count as today (3D 22), so nothing caches the old shade | Shorter haze; lower flat opacity; fog to the back rows | Keeps rule 2's place and size; only the top thins | C2, 3D 20 |
| 4 | `towerShape.ts`: `CROWN_LEAN_DEG` (broken 8, others 0) and `crownLean(kind)` gives the turn about the north-south axis (west high) plus the drop and side shift that put the leaned crown's highest point back at the band-plus-battlement height and centre its box. It works from the crown's corner points (band and each battlement), so the unit test checks the top and the 1.6 m footprint on the same numbers. `Towers.tsx` applies it to the broken crown geometry once | Lean the instance matrix per tower; shorter stubs | Same batch, no extra draw; one place for the maths | C8, 3D 21, 36 |
| 5 | S304 rev 2 (AC8 retired, replaced by S308-AC1) lands in T1's PR, as S302 rev 2 landed in S303-T2's: `check_ac_coverage.py` fails any PR whose tests name a retired criterion, so the retirement and the renames must merge together. Until T1 merges, S304-AC8 stays live and the yard still opens at 50 degrees, so they never disagree on `main`. T1 renames `S304-AC8` in `cameraFit.ts` (comment), `cameraFit.test.ts`, `view.test.ts`, `testHook.test.ts`, `e2e/journeys/view.spec.ts` and 304's `tasks.md`. S304-AC5's drag test reads its start pitch instead of assuming 50 | Keep AC8 and add a second start view | One start view, one criterion | C11 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| Start view | 20 degrees; zoom 1.2 wide, 0.7 tall | More of the yard in view at arrival: about 39 desktop, 36 phone in an unverified prototype |
| Haze | Vertex alpha | None: same box, same draw |
| Broken crown | Built leaning | None: same batch |

Not measurable headless: real GPU frame time with more of the yard in view at arrival.

## Dependencies

- S304 and S307 code merged. No `ci.yml` or `.claude/` change.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S308-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest; e2e | "a fresh view is 20 degrees, 1.2 wide and 0.7 tall"; "a bad aspect counts as wide"; "a 6 m front-row keep is in frame foot to top, and the hero's feet are mid-frame, at 1440 by 900 and 390 by 844"; e2e in `journeys/view.spec.ts` "a fresh visit starts at 20 degrees and 1.2, and a reload starts there again" | yard plan |
| AC2 | Vitest | "haze is 0.55 at the ground and 0.15 at the top, evenly between"; "out-of-range shares clamp"; "the haze geometry carries a four-wide colour that follows it" | none |
| AC3 | Vitest | "a broken crown leans 8 degrees, west high; the others are level"; "a leaned crown's top is the size height for every size"; "every leaned part stays inside 1.6 m" | four sizes |
| AC4 | Vitest; e2e | S307's "at most seven batches" re-run; `scene/towers.spec.ts` caps test, plus "S308-AC4: the start view keeps the 30-tower town under the caps" | sample town |
| AC5 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor` and `spec-checker` on the spec PR; `player-checker` on each task PR (frontend); no economy path.

## Rollback

Revert the task PR. Nothing is stored.

## Risks and open questions

- At 20 degrees the hero walks toward the camera's horizon; S304-T7's walk may prefer a higher start. AC5 judges it.
- A thin haze top may read as less of an unknown. Its foot stays at S302's 0.55; AC5 judges it.
