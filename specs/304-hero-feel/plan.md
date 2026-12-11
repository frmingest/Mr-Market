# S304 plan: The hero moves with weight, and the view turns

| | |
|---|---|
| Spec | `specs/304-hero-feel/specification.md`, rev 1 |
| Spec issue | #174 |

## In plain words

The mover gains a speed that builds and falls instead of jumping, and the hero turns twice as fast. The walk and
run clips play at a pace set by the ground speed, so the feet stop skating. A small pure "view" (turn, tilt and
distance) sits under the camera: the wheel button, Q, E, R, F, the scroll wheel and a finger on the phone change it,
and the walking keys are turned by it. The view starts behind the hero each visit, as today.

No new mesh, file or library. Biggest risk: the browser's own middle-button scroll (decision 6). Undo: revert the
task PRs; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `engine/move/mover.ts` keeps a velocity (`vx`, `vz`). Each 1/60 s step moves it toward wish times speed: up by `ACCEL` 24 m/s² (0 to 4 m/s in 0.17 s), down by `DECEL` 32 m/s² (4 m/s to 0 in 0.125 s over 0.25 m). The share of velocity against the wish falls at `DECEL`, so a reversal slows, then goes. After the push-out, velocity becomes the step's real move, so it never builds against a wall | Instant speed (today); a spring | Constant rates are exact to test and never overshoot | C8, 3D 6, 29 |
| 2 | `TURN_RATE` 12 to 24 per second: a half turn comes within 10 degrees in 0.12 s. The heading still eases toward the wish, never snaps | Face the velocity | Facing the wish turns first, then the body goes: reads as quick | 3D 6 |
| 3 | S301's own unit tests that assume instant speed ("4 m in one second", "half stick, half speed", the 144 Hz and 30 Hz match) are reworded in T1 to measure once at speed; their IDs stay S301-AC2, because that criterion's words do not change. S301-AC10's tests run unchanged | Retire S301-AC2 | The criterion still holds; only plan numbers moved | C11 |
| 4 | Clip pace is pure, in `world/heroClip.ts`: `heroPace(clip, speed)` = speed / the clip's own speed, kept in 0.5 to 2.5. The clip speeds are constants measured once in T2 by a throwaway script (the left foot's backward speed while planted, at the 1.6 m fit), written down with how they were measured; the script is deleted before review. A quick measure gave about 0.6 m/s for `Walking_A` and 2.3 m/s for `Running_A`. `RUN_FROM` drops from 2.5 to 1.4 m/s so each clip stays in its pace range. `Hero.tsx` sets `timeScale` each frame, no allocation | Fixed pace (today); root motion | The clips are in place; matching pace is the standard fix for skating feet | C8, 3D 6, 31 |
| 5 | View is pure, `engine/camera/view.ts`: `{ yaw, pitch, zoom }`, start `{ 0, 50°, 1 }`. `dragView` (0.3° per pixel across, 0.2° per pixel up and down), `keyView` (90°/s turn, 45°/s tilt, zoom by 1.6 times per second), `wheelZoom` (each 100 px of scroll is 10 %), `pinchZoom` (by the fingers' distance ratio). Pitch kept in 20° to 70°, zoom in 0.6 to 1.6, yaw wrapped. `cameraOffset` gains the view: distance times zoom, the view's pitch, turned by yaw. At the start view it equals today's offset exactly | Three's `OrbitControls` (examples) | It owns the camera and its touch handling clashes with the stick; a small pure module is testable | C8, 3D 46 |
| 6 | DOM wiring only, `world/ViewControls.tsx`: pointer events on the canvas. Middle button: `preventDefault` on `pointerdown` and `mousedown` (stops the browser's own wheel-drag scroll), pointer capture, deltas to `dragView`; `auxclick` is stopped too (Linux paste). `wheel` with `passive: false` and `preventDefault`. Touch: one pointer drags, two pinch; the canvas gets `touch-action: none`. The stick is its own element with its own capture, so its finger never reaches the canvas | Window listeners | Only the yard's canvas reacts; the Plain view and buttons keep their keys and clicks | 3D 34 |
| 7 | The pointer-to-gesture logic is pure, `engine/camera/viewGestures.ts`: a list of active pointers in, "drag by dx, dy" or "pinch by ratio" out; a third finger is ignored; a lifted finger restarts from the remaining one with no jump | Logic in the component | C8 | C8 |
| 8 | Walking follows the view: `rotateWish(wish, yaw)` in `engine/move/input.ts`, applied in `Walker.tsx` before the mover, for keys and stick alike. Q, E, R, F, + and - are read by the Walker's existing key handler into a view-keys object; `CameraRig` applies `keyView` each frame | A second key listener | One listener; blur releases all keys as today | 3D 34 |
| 9 | `shared.view` lives in `hookBridge.ts`; `resetShared` puts it back to the start view. Nothing goes to storage | Remember the view | AC8; nothing stored | C9 |
| 10 | The view has no glide in any motion setting: input changes it, the camera shows it that frame. S301's eased follow of the hero is unchanged (and still snaps under reduced motion) | Ease the turn | Direct control feels tighter; reduced motion needs nothing extra | 3D 31 |
| 11 | The test hook gains `view(): { yaw, pitch, zoom } \| null` in degrees, like `position()`: numbers about the camera, never a fact; read-only. e2e drives the view with real mouse, wheel, keys and touch, never through the hook | A writable hook | The hook stays read-only (S301 decision 6) | 3D 48 |
| 12 | Words in `data/words/shell.ts`: `viewHintDesktop` and `viewHintPhone` (the spec's key labels). A second hint line under the walk hint, by tier; the canvas name joins both hints | Change the walk hint | S301's walk hint words stay as S301 wrote them | 3D 38 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `engine/move/mover.ts`, `input.ts` | Velocity, turn rate, `rotateWish` | none |
| `world/heroClip.ts`, `Hero.tsx` | `heroPace`, `timeScale` | none |
| `engine/camera/view.ts`, `viewGestures.ts`, `cameraFit.ts` | New pure view, offset by view | none |
| `world/ViewControls.tsx`, `CameraRig.tsx`, `Walker.tsx`, `WorldPage.tsx` | Wiring and the hint line | none |
| `world/hookBridge.ts`, `engine/testHook/testHook.ts` | `shared.view`, hook key `view` | none |

No new mesh, light or file: draws stay S303's (about 29 desktop, 31 phone measured). A low tilt shows more horizon,
but the horizon is one batched draw, so the count holds; T5 measures it. `WorldPage.tsx` stays 300 lines or fewer.

## Dependencies

- S301 and S303 merged. No `ci.yml` change.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S304-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest | "reaches 4 m/s in 0.12 to 0.25 s"; "stops in 0.15 s within 0.3 m"; "a half stick tops out at half speed"; "speed does not build against a wall" | inline steps |
| AC2 | Vitest | "a half turn faces the way within 10 degrees in 0.15 s"; "a reversal slows, then goes"; "no sideways slide at full speed" | inline steps |
| AC3 | Vitest | "pace is speed over the clip's speed"; "pace stays in 0.5 to 2.5"; "walk and run hand over at 1.4 m/s" | inline speeds |
| AC4 | Vitest; e2e | "up walks away from the camera at any yaw"; "after turning the view, up walks away from the camera" | yaw table; real keys |
| AC5 | Vitest; e2e | "drag turns and tilts, tilt kept in 20 to 70"; "keys turn and tilt by time"; "middle drag turns the view, the page does not scroll" | inline; real mouse |
| AC6 | e2e (phone) | "one finger turns the view while the stick walks" | 390 x 844, touch |
| AC7 | Vitest; e2e | "wheel, keys and pinch keep zoom in 0.6 to 1.6"; "scroll zooms, the page stays" | inline; real wheel |
| AC8 | Vitest; e2e | "the start view equals S301's offset"; "a fresh visit starts behind the hero" | inline; reload |
| AC9 | Vitest | "the view has no glide: no input, no change" | inline frames |
| AC10 | Vitest; e2e | "view hints pass the words lint and fit the line"; "the hint matches the tier" | words; both tiers |
| AC11 | headless 3D | "four sides, low tilt, far zoom: within the caps" | routed sample town |
| AC12 | manual | Faiz's walk, in `evidence.md` | deployed |

## Reviewers this plan needs

`constitution-auditor` (rules 7, 8, 9); `player-checker` (feel, phone touch, reduced motion, budgets). No
`economy-checker`: no money number is computed.

## Rollback

Revert the task PRs. Nothing is stored.

## Risks and open questions

1. Some browsers start their own scroll on a middle press before `pointerdown` reaches the page. Decision 6 stops
   it on both events; T3's e2e checks the page does not scroll, AC12 checks a real mouse.
2. The measured clip speeds are rough until T2. If the run clip plays above 2.5 times at 4 m/s, the cap holds and
   Faiz judges at AC12; a faster clip is a new spec.
3. A low tilt near a wall can put a wall or tree between the camera and the hero. Collision is out of scope; AC12
   decides if a later spec needs it.
