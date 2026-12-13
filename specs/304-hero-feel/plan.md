# S304 plan: The hero moves with weight, and the view turns

| | |
|---|---|
| Spec | `specs/304-hero-feel/specification.md`, rev 1 |
| Spec issue | #174 |

## In plain words

The mover gains a speed that builds and falls instead of jumping, and the hero turns twice as fast. The walk and
run clips play at a pace set by the ground speed, so the feet stop skating. A small pure "view" (turn, tilt and
distance) sits under the camera; mouse, keys and touch change it, and walking follows it. The view starts behind the hero each visit, as today.

No new mesh, file or library. Biggest risk: the browser's own middle-button scroll (decision 6). Undo: revert the
task PRs; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `engine/move/mover.ts` keeps a velocity (`vx`, `vz`). Each 1/60 s step moves it toward wish times speed: up by `ACCEL` 24 m/s² (0 to 4 m/s in 0.17 s), down by `DECEL` 32 m/s² (4 m/s to 0 in 0.125 s over 0.25 m). A new way (turn, reversal, wall) moves velocity straight toward the wish at `REDIRECT` 64 m/s², so a reversal slows, then goes, and a wall slide keeps its share. After the push-out, velocity becomes the step's real move, so it never builds against a wall | Instant speed; a spring | Constant rates are exact and never overshoot | C8, 3D 6, 29 |
| 2 | `TURN_RATE` 12 to 24 rad/s: a half turn is within 10 degrees by 0.15 s. The heading eases toward the wish, never snaps | Face the velocity | Turning first reads as quick | 3D 6 |
| 3 | `advanceMover` takes the rates as optional arguments. S301-AC10's tests pass instant rates, so they test the push-out core as before. S301's tests assuming instant speed ("4 m in one second", half stick, 144 and 30 Hz) are reworded in T1 to measure once at speed; IDs stay S301-AC2. No S301 revision: its words ("the figure walks; the camera follows") still hold, and S301 is at 1,499 words | Retire S301-AC2 | Only S301's plan numbers move | C11 |
| 4 | Clip pace is pure, in `world/heroClip.ts`: `heroPace(clip, speed)` = speed / the clip's own speed, held in 0.5 to 2.5. Clip speeds are constants measured in T2 by a throwaway script (the planted foot's backward speed at the 1.6 m fit), deleted before review; a quick measure gave about 0.6 m/s walking, 2.3 running. `RUN_FROM` 2.5 to 1.4 m/s; S303-AC2's clip tests are updated under their own ID (walk when slow, run at full speed still holds) | Fixed pace; root motion | The clips are in place; matched pace stops skating | C8, 3D 6, 31 |
| 5 | View is pure, `engine/camera/view.ts`: `{ yaw, pitch, zoom }`, start `{ 0, 50°, 1 }`. `dragView`: 0.3° per pixel, right drag swings the camera left; 0.2° per pixel, down drag raises it. `keyView`: Q, E 90°/s; R, F 45°/s; + (`Equal`, `NumpadAdd`) and - (`Minus`, `NumpadSubtract`) zoom 1.6 times a second. `wheelZoom`: 100 px is 10 %, up comes closer. `pinchZoom` by the fingers' distance ratio. Pitch 20° to 70°, zoom 0.6 to 1.6, yaw wrapped; a non-finite input changes nothing. `cameraOffset` gains the view; at the start view it equals today's. All write into given objects, nothing allocated per frame | Three's `OrbitControls` | It owns the camera; its touch clashes with the stick | C2, C8, 3D 6, 46 |
| 6 | DOM wiring only, `world/ViewControls.tsx`: pointer events on the canvas. Middle button: `preventDefault` on `pointerdown` and `mousedown` (stops the browser's own wheel-drag scroll), pointer capture, deltas to `dragView`; `auxclick` is stopped too (Linux paste). `wheel` with `passive: false` and `preventDefault`. Touch: one pointer drags, two pinch; the canvas gets `touch-action: none`. The stick is its own element with its own capture, so its finger never reaches the canvas | Window listeners | Only the canvas reacts | 3D 34 |
| 7 | The pointer-to-gesture logic is pure, `engine/camera/viewGestures.ts`: a list of active pointers in, "drag by dx, dy" or "pinch by ratio" out; a third finger is ignored; a lifted finger restarts from the remaining one with no jump | Logic in the component | C8 | C8 |
| 8 | Walking follows the view: `rotateWish(wish, yaw)` in `engine/move/input.ts`, applied in `Walker.tsx` before the mover, for keys and stick alike. Q, E, R, F, + and - are read by the Walker's existing key handler into a view-keys object; `CameraRig` applies `keyView` each frame | A second key listener | One listener; blur releases all keys | 3D 34 |
| 9 | `shared.view` lives in `hookBridge.ts`; `resetShared` puts it back to the start view. Nothing goes to storage | Remember the view | AC8 | C9 |
| 10 | The view never glides: input changes it, the camera shows it that frame. S301's eased follow is unchanged | Ease the turn | Tighter; reduced motion needs nothing more | 3D 31 |
| 11 | The test hook gains `view()`: a frozen `{ yaw, pitch, zoom }` in degrees, or null if any is not finite, like `position()`; read-only, never a fact. `testHook.test.ts` key lists gain it. e2e drives the view by real mouse, wheel, keys and touch | A writable hook | The hook stays read-only | 3D 48 |
| 12 | Words in `data/words/shell.ts`: `viewHintDesktop` and `viewHintPhone` (the spec's key labels). A second hint line under the walk hint, by tier; the canvas name joins both hints | Change the walk hint | S301's words stay | 3D 38 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

No new mesh, light or file: draws stay S303's (about 29 desktop, 31 phone measured). T6 measures it. `WorldPage.tsx` stays 300 lines or fewer.

## Dependencies

- S301 merged; S303 T1 to T6 merged (T7 is Faiz's walk). No `ci.yml` change.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S304-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest | "reaches 4 m/s in 0.12 to 0.25 s"; "stops in 0.15 s within 0.3 m"; "a half stick tops out at half speed"; "speed does not build against a wall" | inline steps |
| AC2 | Vitest | "a half turn faces the way within 10 degrees in 0.15 s"; "a reversal slows, then goes"; "across-speed under 0.5 m/s from 0.15 s" | inline steps |
| AC3 | Vitest | "pace is speed over the clip's speed"; "pace stays in 0.5 to 2.5"; "walk and run hand over at 1.4 m/s" | inline speeds |
| AC4 | Vitest; e2e | "up walks away from the camera at any yaw"; "after turning the view, up walks away from the camera" | yaw table; real keys |
| AC5 | Vitest; e2e | "drag turns and tilts each way, tilt kept in 20 to 70; a non-finite drag changes nothing"; "keys turn and tilt by time"; "middle drag turns the view, the page does not scroll" | inline; real mouse |
| AC6 | e2e (phone) | "one finger turns the view while the stick walks" | 390 x 844, touch |
| AC7 | Vitest; e2e | "wheel, keys and pinch keep zoom in 0.6 to 1.6"; "scroll zooms, the page stays" | inline; real wheel |
| AC8 | Vitest; e2e | "the start view equals S301's offset"; "a fresh visit starts behind the hero" | inline; reload |
| AC9 | Vitest | "the view has no glide: no input, no change" | inline frames |
| AC10 | Vitest; e2e | "view hints name their keys and pass the words lint"; "the hint matches the tier" | words; both tiers |
| AC11 | headless 3D | "four sides, low tilt, far zoom: within the caps" | routed sample town |
| AC12 | manual | Faiz's walk, in `evidence.md` | deployed |

## Reviewers this plan needs

`constitution-auditor` (rules 7, 8, 9); `player-checker` (feel, phone touch, reduced motion, budgets). No
`economy-checker`: no money number is computed.

## Rollback

Revert the task PRs. Nothing is stored.

## Risks and open questions

1. A browser may start its own middle-button scroll; decision 6 stops both events, AC12 checks a real mouse.
2. The measured clip speeds are rough until T2. If the run clip plays above 2.5 times at 4 m/s, the cap holds and
   Faiz judges at AC12; a faster clip is a new spec.
3. A low tilt near a wall can put a wall or tree between the camera and the hero. Collision is out of scope; AC12
   decides if a later spec needs it.
