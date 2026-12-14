# S306 plan: Hold Shift to run

| | |
|---|---|
| Spec | `specs/306-hold-shift-run/specification.md`, rev 1 |
| Spec issue | #253 |

## In plain words

The key reader learns Shift. While it is held, the Walker asks the mover for 6 m/s instead of 4. The mover's
weight already builds and sheds speed, so the run starts, ends and turns with no new rule. The run clip already
plays at ground speed; 6 m/s stays inside its pace limit. The desktop canvas name gains four words for screen
readers; the on-screen hint stays as it is, because the yard is already over its word budget.

No new mesh, file or library. Biggest risk: the camera trails a little further at a run (1 m instead of 0.7 m);
Faiz judges it at the walk. Undo: revert the task PR; nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `engine/move/mover.ts` gains `RUN_SPEED` 6 m/s (1.5 times `WALK_SPEED`) and a pure `topSpeed(run)`. `advanceMover` already takes the speed; nothing else in it changes. A run reaches 6 m/s from 4 in 0.083 s (`ACCEL` 24), returns in 0.0625 s, 4 steps of 1/60 s (`DECEL` 32), stops from 6 in 0.20 s over 0.51 m, and keeps S304-AC2's across-speed under 0.26 m/s (measured with a throwaway script, deleted) | A multiplier on the wish; a second set of rates | One number, the existing weight | C8, 3D 6, 29 |
| 2 | `engine/move/input.ts`: `Keys` gains `run`. The key id `Shift` (both Shift keys: `keyIdOf` gives `e.key` for non-letter codes) sets it; `keyDown` and `keyUp` still return false for it, so the Walker never stops Shift's own browser action. `releaseAll` (window blur) clears it | Read `e.shiftKey` on each move key | Letting go of Shift alone must end the run | 3D 34 |
| 3 | `world/Walker.tsx` passes `topSpeed(keys.run)` to `advanceMover`, for keys and stick alike (a tablet with a keyboard runs too; a phone has no Shift) | Keys only | One line; the stick's share of speed carries over | 3D 34 |
| 4 | Clip pace is unchanged: `heroPace("Running_A", 6)` is 2.45, under `PACE_MAX` 2.5. A unit test pins `RUN_SPEED / CLIP_SPEED.Running_A < PACE_MAX`, so a later speed change fails loudly | Raise `PACE_MAX`; a sprint clip | No new clip; feet keep pace | 3D 6, 31 |
| 5 | Words in `data/words/shell.ts`: a new `runHintDesktop` "Hold Shift to run." (4 words). `WorldPage.tsx` adds it to the canvas name on the desktop tier only; the visible `.world-hint` lines are unchanged. `words.snapshot.txt`, `words.test.ts` and the S301-AC7 canvas-name pattern follow | Append to the visible view hint | The desktop yard shows 51 words at cold load (45 without the guide), over player-experience rule 20's 35; a change must not raise it | 3D 38, PX 20 |
| 6 | No S304 or S301 revision. S304's "top speed stays 4 m/s" and its out-of-scope "a new top speed" are S304's own scope, and stay true of walking; S304 is at 1,484 words. S301's "Mover 4 m/s" row stays true of walking | Revise S304 | Both specs are at their word budget | C11 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

No new mesh, light or file: draws stay as S304-T6 measured them headless (desktop max 38 of 70, phone 38 of 45); that count test is red on main until its fix merges. The camera's follow
(`FOLLOW_RATE` 6) trails by speed over rate: 0.67 m walking, 1 m running; no change, AC6 judges it.

## Dependencies

- S304 T1 to T6 merged. No `ci.yml` or `.claude/` change.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S306-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest; e2e | "Shift raises the top speed to 6 m/s within 0.25 s and back to 4 without stopping, never above 6"; "a half stick with Shift runs at 1.5 times its walk"; "holding Shift covers at least 1.2 times the ground of a walk in the same second" (CI's software GL drops frame time, so the exact numbers are the unit tests') | inline steps; real keys, hook `position()` |
| AC2 | Vitest | "a run stops in 12 steps (0.2 s) within 0.6 m"; "S304-AC2's turn and across-speed hold at a run"; "a run does not pass through or stick on a box" | inline steps, one box |
| AC3 | Vitest | "the run clip's pace at 6 m/s stays under the 2.5 hold" | constants |
| AC4 | Vitest | "Shift alone gives no wish and is not ours to stop"; "Shift first, then W, runs; Shift let go while still, then W, walks"; "release-all ends the run and the walk" | `Keys` object |
| AC5 | Vitest; e2e | "the run words pass the lint"; "on desktop the canvas name ends with the run words, the visible hint is unchanged"; the phone canvas name pattern has no run words | words; both tiers |
| AC6 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor` and `spec-checker` on the spec PR; `player-checker` on the task PR (frontend); no
economy path changes.

## Rollback

Revert the task PR. Nothing is stored, so nothing is left behind.

## Risks and open questions

- Camera trail at a run (decision note above): if AC6 says it lags, a follow-rate tweak is a new revision.
- Sticky Keys on Windows offers itself after five quick Shift presses; holding Shift does not trigger it.
