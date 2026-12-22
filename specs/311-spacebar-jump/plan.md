# S311 plan: Jump with the spacebar

| | |
|---|---|
| Spec | `specs/311-spacebar-jump/specification.md`, rev 1 |
| Spec issue | #341 |

## In plain words

The hero's mover gains a height and an upward speed, with Aladdin's two numbers. Space is read beside the
other keys, but a button, a card or a text field that has focus keeps it. Obstacles stay flat outlines on the ground,
so they block at every height. The camera rises with the hero, and stays level for people who ask
for less motion.

No physics engine, no new library, nothing new drawn. Biggest risk: Space also presses a focused button, so one test
covers each side. Undo: revert the one task PR.

Aladdin source at `7ced1af`, in `frontend/src/game3d/`: `movement.ts` (`JUMP_SPEED`), `Scene.tsx` (gravity),
`Player.tsx` (grounded rule, camera focus), `useKeys.ts` (Space).

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `engine/move/mover.ts`: `MoverState` gains `y`, `vy` and `fromY` (the step's start, beside `fromX`), and `Pose` gains `y`, which `drawnPose` glides like x and z; constants `JUMP_SPEED` 8.5 and `GRAVITY` 25 with their `// Source:` line. `advanceMover` takes two last arguments, `held` and `tap` (default false): `held` counts on every step, `tap` only on the frame's first. A pure `stepHeight(s, jump)` runs inside each fixed step: on the ground with `jump`, `vy` = 8.5; then, if rising or airborne, `vy -= 25/60`, `y += vy/60`; at `y <= 0` both become 0 | Rapier; a formula of time | Same step order as Aladdin's engine; exact values to test | C1, C8, 3D 29 |
| 2 | XZ code and `Box` are untouched, so a box blocks at every height | A height on each box | Faiz asked for a jump, not climbing; no way out of the yard | 3D 29, 30 |
| 3 | `engine/move/input.ts`: `Keys` gains `jump` (held) and `jumpTap` (pressed since the last step). `keyIdOf` returns "Space" for that code. Key down sets both and returns true (scroll stopped); key up clears `jump` only and returns false, as Shift does, so a button's click on key up is never stopped; `releaseAll` clears both. The Walker passes both to the mover and clears `jumpTap` once a step has run, so a short tap on a slow frame counts and a tap in the air is dropped | Held only (Aladdin) | A tap shorter than a frame would be lost | C8 |
| 4 | `ownsSpace(target)` in `input.ts`: true when the target has a `closest` match for `button, a[href], summary, [role=button], [role=dialog], [role=alertdialog]`. The Walker then ignores a Space key down and does not stop its default. Fields and modifiers are already `ignoreKeyDown`'s | Only when nothing has focus | After Skip the guide box holds focus, and Space must still jump there | 3D 34 |
| 5 | `engine/camera/cameraFit.ts`: `focusHeight(heroY, reduced)` is 1.5 + heroY when `reduced` is false, else 1.5. `CameraRig` passes `shared.drawn.y`, for the target and the aim | Always follow | An unasked camera bob is motion | 3D 31 |
| 6 | `world/Walker.tsx`: the hero and its fallback sit in an inner group whose `y` is the drawn pose's; the blob shadow stays in the outer group. Desktop's real shadow follows by itself | Lift the whole group | The shadow marks the landing spot | 3D 6 |
| 7 | `placeMover` (used by `resetShared`) also clears `y`, `vy` and `fromY`; a pure `land(m)` clears those three only, called when the Walker unmounts (the Plain view) | Reset the spot too | The Plain view keeps the hero's spot | C8 |
| 8 | Test hook gains `height()`: metres, null if not finite. `position()` keeps its shape | `y` in `position()` | Existing tests compare the whole object | 3D 34 |
| 9 | Words: `jumpHintDesktop` "Press Space to jump." in `data/words/shell.ts`, last in the desktop canvas name only | Visible hint | Spec, question 4 | 3D 38, PX 14 |
| 10 | D-066 in `specs/decisions.md` rides the spec PR. S311-T1 rewrites 3D standard rule 29 to match: "no jump" goes; a jump only changes height, obstacles block at every height, the hero always lands on the ground | Both in the spec PR | The PR check lets a spec PR change only `specs/` | C11 |
| 11 | S311-T1 revises S306 (rev 3): AC5 retired, replaced by S311-AC6. Its tests move to the new ID: `words.test.ts`, `e2e/journeys/run.spec.ts`, and the name pattern in `e2e/journeys/access.spec.ts`; `words.snapshot.txt` follows | Retire in the spec PR | `main`'s tests would name a retired ID | C3, C11 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

No new mesh, light, file or clip. Draw counts are unchanged; the caps tests run as they are.

## Dependencies

- Needs S310-T1 to T3 (on `main`) and PR #345 (S310-AC12), which adds `drawnPose`, `placeMover` and `shared.drawn`. New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S311-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest | "peaks at 1.375 m on step 20 and lands at exactly 0 on step 40"; "the same arc at 144 Hz and 30 Hz frames" | inline steps |
| AC2 | Vitest; e2e | "a held jump takes off on the step after landing"; "a tap in the air is forgotten, also when a 3-step frame lands"; "a tap let go before a step still jumps"; "a real Space press lifts the hero and it lands" | `Keys`; real key, hook `height()` |
| AC3 | Vitest | "air speed, stop and turn equal the ground's"; "a 0.4 m wall holds at 11 m/s through a jump" | inline steps |
| AC4 | Vitest; e2e | "buttons, links and dialogs own Space"; "Space with Ctrl, Alt or Cmd, or in a field, is ignored"; "letting go ends no arc"; "a Space key up is never stopped"; "Space on a focused button presses it and does not jump"; "Space in the yard has its default stopped" | stub targets; real key |
| AC5 | Vitest | "at 60, 75, 144 and 165 Hz the drawn height never steps back on the way up and trails by at most one step"; "the focus follows the hero's height; reduced or unknown motion keeps it at 1.5"; "the blob shadow is outside the lifted group" | pure; source read |
| AC6 | Vitest; e2e | "the desktop name ends with the jump and passes the lint"; "the visible hint and the phone's name do not mention Space" | words; both tiers |
| AC7 | Vitest | "a placed mover stands at the start with no height or speed"; "land keeps the spot and clears the jump" | pure |
| AC8 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor`, `spec-checker` and `truth-checker` on both PRs; `player-checker` on the task PR. No economy path changes.

## Rollback

Revert the task PR. Nothing is stored.

## Risks and open questions

- After a click on a HUD button, or a card that closes and hands focus back, that button keeps focus, so Space presses it again until the player clicks the yard.
  This is the browser's rule and keyboard players need it. AC8 judges it.
- CI's software renderer is slow, so e2e checks only that the hero rises and lands, never the height.
