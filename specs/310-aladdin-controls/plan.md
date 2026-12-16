# S310 plan: Keyboard and mouse controls as in Aladdin

| | |
|---|---|
| Spec | `specs/310-aladdin-controls/specification.md`, rev 1 |
| Spec issue | #295 |

## In plain words

Aladdin's numbers go into Mr Market's own pure modules; no Aladdin file is copied (Aladdin drives a rapier
body). The mover loses its weight and gains Aladdin's speeds, turn
rate and jump. The view switches to Aladdin's units (radians and metres) and limits. The camera stands where
Aladdin's stands and eases the same way. A left click captures the mouse; the middle button stops turning
the view.

No new mesh or library. Biggest risk: a lower, closer camera shows more of the town at once; the
draw-cap test runs from the lowest, furthest view (decision 9). Undo: revert the task PRs; nothing is stored.

Aladdin source at `7ced1af`, in `frontend/src/game3d/`: `movement.ts`, `useOrbit.ts`, `useKeys.ts`,
`Player.tsx`, `Scene.tsx`.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `engine/move/mover.ts`: `WALK_SPEED` 6, `RUN_SPEED` 11, `TURN_RATE` 12. The Walker passes `INSTANT` rates, so velocity is the wish from the first step and 0 on the first step without one; The weight constants and tests go. Facing eases only while moving, as now: from a reversal it is within 10 degrees after ln(18)/12 = 0.241 s | Keep a light ramp | Aladdin sets the velocity outright (`setLinvel`) | C8, 3D 6 |
| 2 | Jump in the mover: `y`, `vy`, `JUMP_SPEED` 8.5 m/s, `GRAVITY` 25 m/s². `advanceMover` takes `jump` (Space held); on the ground (`y` 0, `vy` not above 0.1, Aladdin's test) it sets `vy`; each step applies gravity and lands at 0. Peak 1.445 m, 0.68 s in the air. Boxes stay walls at any height | Stand on boxes | The boxes have no tops; S301-AC10 holds | C8 |
| 3 | `engine/move/input.ts`: `Keys` gains `jump` for the code `Space` (default stopped, like the arrows). A key down inside an `INPUT`, `TEXTAREA`, `SELECT` or editable element, or with Ctrl, Alt or Cmd, is ignored; a key up always counts. The Walker calls `releaseAll` on window `blur`, `contextmenu`, `pointerlockchange` and a hidden `visibilitychange` | Release on blur only | Aladdin's `useKeys` rules | 3D 34 |
| 4 | `engine/camera/view.ts` becomes Aladdin's orbit: `{ yaw, pitch, distance }` in radians and metres. Start `{ 0, 0.45, 7 }`. Pitch -1.4 to 1.25; distance 3 to 11. `lookView(v, dx, dy)`: yaw -= dx x 0.0025, pitch += dy x 0.0025. `wheelStep(v, deltaY)`: distance += sign(deltaY) x 0.8, so a notch's size does not matter. Q, E at pi/2 rad/s and R, F at pi/4 rad/s (S304's 90 and 45 degrees); + and - at 1.6 times a second; the phone's drag and pinch keep S304's rates | Keep degrees and a zoom share | Every number checks against Aladdin's code | C8 |
| 5 | `engine/camera/cameraFit.ts` becomes Aladdin's camera maths: `cameraOffset(view, out)` with the camera height held at 0.05 or more, `lookUpHeight(pitch, distance)` for the lifted aim, `FOCUS_HEIGHT` 1.5, `FOLLOW_RATE` 14 and a 3D `followStep`. S301's fit goes; S301-AC2's test checks the hero stays mid-frame in portrait | Keep the fit for portrait | Aladdin uses one distance on every screen | 3D 6, 46 |
| 6 | `world/CameraRig.tsx`: the camera position eases to focus + offset at rate 14 (`1 - exp(-14 dt)`), focus = hero x, hero y + 1.5, hero z; it looks at focus + `lookUpHeight`; `FOV` 60. Reduced motion or unknown: position set each frame. The first frame of a visit sets it, so arrival has no fly-in | Ease the aim (today) | Aladdin's follow; no fly-in (S308) | 3D 31 |
| 7 | `world/ViewControls.tsx`: a left mouse `mousedown` on the canvas starts a drag and asks `requestPointerLock` (a refusal is caught; the drag still looks). Window `mousemove` calls `lookView(movementX, movementY)` while locked or dragging; window `mouseup` ends the drag. A mouse event within 800 ms of a touch is ignored (the browser's made-up click). Unmount frees the lock. The middle-button handlers go. Touch handling is unchanged | Keep the middle drag too | Faiz asked for Aladdin's exactly | 3D 34 |
| 8 | Words in `data/words/shell.ts`: `viewHintDesktop` "Click to look around (Q, E, R, F); Esc lets go. Scroll to zoom (+, -). Shift runs, Space jumps." (19 words, 3 more than today). `viewHintPhone`, `walkHint` and `runHintDesktop` stay. Snapshot and words test follow | Aladdin's line | Game voice; rule 34's key labels | 3D 38, PX 20 |
| 9 | Draw caps: `e2e/scene/towers.spec.ts` S304-AC11 turns the view to four sides at pitch 0.05 and distance 11 (the lowest camera height and the furthest distance), and the S308 arrival count moves to the new start view | Count the start only | The worst case | 3D 6 |
| 10 | The test hook's `view()` returns `{ yaw, pitch, distance }` (radians, metres), frozen, null if not finite; `testHook.test.ts` follows | Keep `zoom` | One set of units | 3D 34 |
| 11 | Retirements ride the task that changes the code, so `check_ac_coverage` stays green: T1 retires S304-AC1, AC2 and S306-AC1 to AC4; T2 retires S304-AC7 and S308-AC1; T3 retires S304-AC5 and AC10. Each renames the tests it moves to S310 IDs | Retire in the spec PR | `main`'s tests would name retired IDs | C11 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

No new mesh, light or file. A jump moves the hero's group up; the blob shadow is drawn at `-y`, so it stays
on the ground. The run clip's pace holds at 2.5 times above 6.1 m/s (S304-AC3 unchanged); AC11 judges it.

## Dependencies

- S304 T1 to T6, S306-T1 merged. T2 waits for S308-T1 (PR #294), whose start view it replaces.
- New libraries or services: none. Settings Faiz sets: none. No `ci.yml` or `.claude/` change.

## Test plan

| AC | Level | Test name (prefix `S310-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest; e2e | "6 m/s from the first step and 0 on the first step after"; "Shift gives 11 m/s"; "a diagonal is no faster"; "a half stick moves at half"; "a run covers at least 1.2 times a walk's ground in a second" | inline steps; real keys, hook `position()` |
| AC2 | Vitest | "a reversal faces within 10 degrees by 0.25 s, eased"; "standing keeps its facing" | inline steps |
| AC3 | Vitest; e2e | "a jump rises at 8.5 m/s, tops at 1.445 m and lands after 0.68 s"; "Space in the air does nothing; held, it jumps again on landing"; "a box blocks in the air"; "Space jumps and the page does not scroll" | inline steps, one box; real Space |
| AC4 | Vitest; e2e | "a move of dx, dy turns the view 0.0025 rad a pixel"; "a left drag looks when the lock is refused"; "the middle button no longer turns the view"; "Q, E, R, F still turn and tilt" | pure view; real mouse |
| AC5 | Vitest | "pitch stays in -1.4 to 1.25"; "below 0.05 the camera height holds and the aim lifts" | pure camera |
| AC6 | Vitest; e2e | "a notch moves 0.8 m whatever its size"; "distance stays 3 to 11"; "+ and - and the pinch stay within it"; "the wheel does not scroll the page" | pure view; real wheel |
| AC7 | Vitest; e2e | "a visit starts at 0, 0.45 rad, 7 m, aimed 1.5 m up, 60 degrees"; "the same on a phone" | hook `view()` |
| AC8 | Vitest | "the camera eases at 14 a second"; "reduced or unknown motion puts it in place each frame" | pure follow |
| AC9 | Vitest; e2e | "a key down in a field or with a modifier moves nothing; a key up always counts"; "blur, hidden tab, right-click menu and lock change let go of every key" | `Keys` object; real keys |
| AC10 | Vitest; e2e | "the desktop hint names the click, Esc, the wheel, Shift and Space and passes the lint"; "the phone hint is unchanged" | words; both tiers |
| AC11 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor` and `spec-checker` on the spec PR; `player-checker` on every task PR (frontend); no
economy path changes.

## Rollback

Revert the task PRs in reverse order. Nothing is stored, so nothing is left behind.

## Risks and open questions

- Pointer lock in headless Chromium may be refused; decision 7's drag path is then what e2e drives.
- A captured mouse needs Esc before a HUD button, and 11 m/s crosses the 40 m yard in under 4 s, as in
  Aladdin. AC11 judges both.
