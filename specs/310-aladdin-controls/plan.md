# S310 plan: Keyboard and mouse controls as in Aladdin

| | |
|---|---|
| Spec | `specs/310-aladdin-controls/specification.md`, rev 1 |
| Spec issue | #295 |

## In plain words

Aladdin's numbers go into Mr Market's own pure modules; no Aladdin file is copied. The mover loses its weight and gains Aladdin's speeds and turn
rate. The view switches to Aladdin's units (radians and metres) and limits. The camera stands where
Aladdin's stands and eases the same way. A left click captures the mouse; the middle button stops turning
the view.

No new mesh or library, and no jump (D-025, 3D rule 29). Biggest risk: a lower, closer camera shows more of the town at once; the
draw-cap test runs from the lowest, furthest view (decision 9). Undo: revert the task PRs.

Aladdin source at `7ced1af`, in `frontend/src/game3d/`: `movement.ts`, `useOrbit.ts`, `useKeys.ts`,
`Player.tsx`, `Scene.tsx`.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `engine/move/mover.ts`: `WALK_SPEED` 6, `RUN_SPEED` 11. The Walker passes `INSTANT` rates, so velocity is the wish from the first step and 0 on the first step without one; the weight constants and tests go. Facing: Aladdin's per-frame blend `min(1, 12 dt)`, run per fixed step as a fifth of the gap (`TURN_SHARE` 0.2), only while moving; from a reversal 0.8^13 < 1/18, so within 10 degrees after 13 steps (0.217 s). The thin-wall test runs at 11 m/s | A light ramp; exponential easing | Aladdin's own laws | C8, 3D 6, 29 |
| 2 | No jump (D-025): Space stays the browser's | Aladdin's jump | A Decision issue first | 3D 29 |
| 3 | `engine/move/input.ts`: A key down inside an `INPUT`, `TEXTAREA`, `SELECT` or editable element, or with Ctrl, Alt or Cmd, is ignored; a key up always counts. The Walker calls `releaseAll` on window `blur`, `contextmenu`, `pointerlockchange` and a hidden `visibilitychange` | Release on blur only | Aladdin's `useKeys` rules | 3D 34 |
| 4 | `engine/camera/view.ts` becomes Aladdin's orbit: `{ yaw, pitch, distance }` in radians and metres. Start `{ 0, 0.45, 7 }`. Pitch -1.4 to 1.25; distance 3 to 11. `lookView(v, dx, dy)`: yaw -= dx x 0.0025, pitch += dy x 0.0025. `wheelStep(v, deltaY)`: distance += sign(deltaY) x 0.8, so a notch's size does not matter. Q, E at pi/2 rad/s and R, F at pi/4 rad/s; + and - at 1.6 times a second; the phone's drag at 0.3 and 0.2 degrees a pixel in radians; pinch scales by the gap. Start distance `startDistance(aspect)`: 7, or 7 / aspect when aspect < 1, at most 11 | Keep degrees and a zoom share | Every number checks against Aladdin's code | C8 |
| 5 | `engine/camera/cameraFit.ts` becomes Aladdin's camera maths: `cameraOffset(view, out)` with the camera height held at 0.05 or more, `lookUpHeight(pitch, distance)` for the lifted aim, `FOCUS_HEIGHT` 1.5, `FOLLOW_RATE` 14 and a 3D `followStep`, all writing into passed objects. The pure fit for rule 46 is `startDistance` (decision 4): unit tested, and T2's PR carries a 390x844 screenshot; S301-AC2's test reads it | Aladdin's one distance on every screen | Rule 46; desktop stays exact | 3D 6, 46 |
| 6 | `world/CameraRig.tsx`: the camera position eases to focus + offset at rate 14 (`1 - exp(-14 dt)`), focus = hero x, hero y + 1.5, hero z; it looks at focus + `lookUpHeight`; `FOV` 60; vectors are made once, never in the frame. Reduced or unknown motion: set each frame. A visit's first frame sets it (no fly-in) | Ease the aim (today) | Aladdin's follow; no fly-in (S308) | 3D 31 |
| 7 | `world/ViewControls.tsx`: a left mouse `mousedown` on the canvas starts a drag and asks `requestPointerLock` (a refusal is caught; the drag still looks). Window `mousemove` calls `lookView(movementX, movementY)` while locked or dragging; window `mouseup` ends the drag. A mouse event within 800 ms of a touch is ignored (the browser's made-up click). Unmount frees the lock. The middle-button handlers go. HUD buttons are DOM over the canvas, so their clicks never reach it. Touch handling is unchanged | Keep the middle drag too | Faiz asked for Aladdin's exactly | 3D 34 |
| 8 | Words in `data/words/shell.ts`: `viewHintDesktop` becomes the spec's AC10 line (17 words, 1 fewer than today). `viewHintPhone`, `walkHint` and `runHintDesktop` (canvas name only) stay. Snapshot and words test follow | Aladdin's line | Game voice; rule 34's key labels; PX 20 | 3D 38, PX 20 |
| 9 | Draw caps: `e2e/scene/towers.spec.ts` S304-AC11 turns the view to four sides at pitch 0.05 and distance 11 (the lowest camera height and the furthest distance), and the S308 arrival count moves to the new start view | Count the start only | The worst case | 3D 6 |
| 10 | The test hook's `view()` returns `{ yaw, pitch, distance }` (radians, metres), frozen, null if not finite; `testHook.test.ts` follows | Keep `zoom` | One set of units | 3D 34 |
| 11 | Retirements ride the task that changes the code, so `check_ac_coverage` stays green. T1: S304-AC1, AC2; S306-AC1 to AC4, AC6. T2: S304-AC5 to AC8 (AC8 if S308 has not retired it) and S308-AC1; the middle drag stays, untested, until T3. T3: S304-AC10, AC12. Each renames the tests it moves to S310 IDs. Every ported constant block carries `// Source: Aladdin <path> at 7ced1af` (C3) | Retire in the spec PR | `main`'s tests would name retired IDs | C3, C11 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

No new mesh, light or file. The run clip's pace holds at 2.5 times above 6.1 m/s (S304-AC3 unchanged); AC11 judges it.

## Dependencies

- S304 T1 to T6, S306-T1 merged. T2 replaces S308-T1's start view (PR #294): Faiz closes #294, or it merges first.
- New libraries or services: none. Settings Faiz sets: none. No `ci.yml` or `.claude/` change.

## Test plan

| AC | Level | Test name (prefix `S310-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest; e2e | "6 m/s from the first step and 0 on the first step after"; "Shift gives 11 m/s"; "a diagonal is no faster"; "a half stick moves at half"; "a 0.4 m wall holds at 11 m/s"; "a run covers at least 1.2 times a walk's ground in a second" | inline steps; real keys, hook `position()` |
| AC2 | Vitest | "each step turns a fifth of the gap; a reversal is within 10 degrees after 13 steps"; "standing keeps its facing" | inline steps |
| AC3 | Vitest; e2e | "a move of dx, dy turns the view 0.0025 rad a pixel"; "a left drag looks when the lock is refused"; "the middle button no longer turns the view"; "a HUD click captures nothing" | pure view; real mouse |
| AC4 | Vitest | "pitch stays in -1.4 to 1.25"; "below 0.05 the camera height holds and the aim lifts" | pure camera |
| AC5 | Vitest; e2e | "Q, E turn at pi/2 and R, F tilt at pi/4 rad/s"; "a phone finger turns while the stick walks" | pure view; real keys, touch |
| AC6 | Vitest; e2e | "a notch moves 0.8 m whatever its size"; "distance stays 3 to 11"; "+ and - and the pinch stay within it"; "the wheel does not scroll the page" | pure view; real wheel |
| AC7 | Vitest; e2e | "a visit starts at 0, 0.45 rad, 7 m, aimed 1.5 m up, 60 degrees, in place on the first frame"; "a 390x844 phone starts at 11 m" | hook `view()` |
| AC8 | Vitest | "the camera eases at 14 a second"; "reduced or unknown motion puts it in place each frame" | pure follow |
| AC9 | Vitest; e2e | "a key down in a field or with a modifier moves nothing; a key up always counts"; "blur, hidden tab, right-click menu and lock change let go of every key" | `Keys` object; real keys |
| AC10 | Vitest; e2e | "the desktop hint is AC10's line and passes the lint"; "the phone hint is unchanged" | words; both tiers |
| AC11 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor` and `spec-checker` on the spec PR; `player-checker` on every task PR (frontend); no
economy path changes.

## Rollback

Revert the task PRs in reverse order. Nothing is stored, so nothing is left behind.

## Risks and open questions

- Pointer lock in headless Chromium may be refused; decision 7's drag path is then what e2e drives.
- A captured mouse hides the cursor, so a HUD button needs Esc first; 11 m/s crosses the 40 m yard in under 4 s, as in
  Aladdin. AC11 judges both.
