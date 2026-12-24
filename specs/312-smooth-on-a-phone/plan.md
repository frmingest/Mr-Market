# S312 plan: Smooth on a phone

| | |
|---|---|
| Spec | `specs/312-smooth-on-a-phone/specification.md`, rev 1 |
| Spec issue | #416 |

## In plain words

Five small changes. The build writes a squeezed copy beside each game file, and the server sends that
copy. The sharpness rule gets a memory. A small timer lets a resting phone skip every second picture. A watcher redraws
a lost picture. A speed check in the developer view gives you numbers for your phone.

Biggest risk: only a real phone shows smoothness and heat; here we count draws, bytes and rules.
Undo: revert the task's PR.

## What was measured first (main at 53ff2e1, headless)

| What | Found |
|---|---|
| Cold phone load, local server | 2.83 MB on the wire, no `Content-Encoding`. The built files together: 2.95 MB plain, 1.15 MB gzip, 0.92 MB brotli |
| Yard at the start view, phone tier | 36 draws, 66,314 triangles |
| `qualityStep` fed 40 ms sharp and 20 ms soft for 2 minutes | A change about every 3 and then 10 seconds, without end |
| `qualityStep` fed steady 33.3 ms (a 30 Hz cap) | Goes soft after 3 s and stays soft |
| `WEBGL_lose_context`, restore called after | three.js goes on drawing |
| The same, no restore | An empty loop; no line, no redraw |

Not checked: whether Railway's edge already compresses.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D standard) |
|---|---|---|---|---|
| 1 | A Vite plugin (`frontend/src/build/precompress.ts`, where Vitest and `tsc` look; Node's own `zlib`) writes `X.br` (quality 11) and `X.gz` (level 9) beside each `dist/assets/` file of type js, css or glb, only when smaller. `backend/app/web/encoding.py` holds a pure `pick_encoding(accept_encoding)` (`br`, then `gzip`, else none; `q=0` refuses; `*` counts) and `pages.py` sends the sibling with `Content-Encoding`, the original file's media type and `Vary: Accept-Encoding` on every asset answer | Starlette's `GZipMiddleware`; trusting Railway's edge; meshopt models | The middleware would also squeeze `/api` and pages, next to the session (BREACH). Precompressed costs the server nothing. 3D 15 bars meshopt on the hero | C7, C9, 3D 5 |
| 2 | A request for `X.br` or `X.gz` itself stays a plain open file (the same public bytes); no change to `open_routes.py` | Refusing them | No secret in them; the closed-by-default list stays as it is | C9 |
| 3 | `engine/tier/quality.ts` keeps `qualityStep` and its limits. `QualityState` gains `slowTimes: number[]` per level, `sharpMs` (the sharpest level's latest slow average) and `held`. Up is refused to a level whose `slowTimes` is 2. On the last level, in its first window after a step down (later heat proves nothing), slow and over 0.9 of `sharpMs`: step 0, `held`; a held state never moves. T2 adds the exception to 3D rule 7's text | A higher limit (36 ms); guessing the 30 Hz cap from steady frames | One rule covers the cap and a busy processor; the 33 ms stays | C8, 3D 7 |
| 4 | The quality state lives in `shared` (`world/hookBridge.ts`), not in `PerfProbe`'s ref, so the Plain view and a fresh drawing keep it; `WorldPage` keeps its `step`. `resetShared` clears it | Local storage | A visit's memory, never stored | C8, 3D 6 |
| 5 | `engine/tier/pace.ts`, pure: `resting(nowMs, lastMoveMs)` (2,000 ms) and `drawDue(nowMs, lastDrawMs, resting)`: due after 1000/60 less 6 ms, or 1000/30 less 6 ms when resting. The 6 ms slack lets 60 and 90 Hz draw every tick, and 120 Hz every second one. `WorldPage` sets `frameloop` by tier (phone `demand`); `world/Pace.tsx`'s own `requestAnimationFrame` tick calls `advance()` when due (`invalidate()` skips alternate ticks). It compares mover, height, stick and view with one object made at the start; a walk key wakes it through the mover, one resting frame later. The test hook gains `resting()`, a yes or no | `frameloop="never"` with `advance`; lowering the clip rate | `demand` keeps fiber's own clock and resize redraws. The mover already spreads a 33 ms frame over fixed steps | C8, 3D 6, 29 |
| 6 | While resting, while the picture is lost, before the models are drawn or failed, and for the frame after, `PerfProbe` calls `pauseQuality(state)`, which empties both windows | Judging them | Those frames say nothing about the level | 3D 7 |
| 7 | `engine/start/lostPicture.ts`, pure: `lost`, `restored`, `tick(visibleMs)` giving `wait`, `redraw` or `plain`; 3,000 ms, 2 redraws. The state and its timer live in `world/useLostPicture.ts`, called by `WorldPage`, so a new `Canvas` keeps the count; the line is a `role="status"` outside the canvas. three.js already calls `preventDefault`. `redraw` is a new `Canvas` key; `plain`, or a redraw that fails to start, is `setView("plain")`. Hero, view and card already live outside the canvas; leaving the ground is not kept (the hero lands, S311-AC7) | Reloading the page | A reload loses the open card and the hero's place | C8, 3D 26, 45 |
| 8 | `engine/perf/speedCheck.ts`, pure: `speedRoute(tMs, reduced, out)` writes a ground direction and a yaw into `out`; `summarise(frames)` gives the average (frames over total time), the 95th-percentile and longest frame; `hud/speedCheckLogic.ts` gives the list and the copy text (`engine/` may not read words). `copyLine(clipboard, text)` answers "copied" or "by hand" (missing, refused, thrown). `world/SpeedRunner.tsx` sets `shared.view`, turns the direction back by the yaw into `shared.stick`, and records into a buffer made at the start. `hud/SpeedCheck.tsx` is a sibling of the overlay, which is hidden from screen readers; the overlay's open state moves to `WorldPage` | Copying Safari's profiler numbers by hand | Same route each time, so runs compare | C8, 3D 3, 4, 6 |
| 9 | Data fetched is the sum of `transferSize` over the page and its resource entries, "?" if any lacks it; `shared` notes once when the models first read `drawn`, "?" if they failed | A server count | Already in the browser, nothing sent | C2 |
| 10 | `docs/3d/perf-table.md` (3D 4) starts with the headless counts and a "not measured" row for Faiz's phone | Waiting for the numbers | Faiz only pastes his line | C10, 3D 4 |

## Data and API

No table, field or endpoint changes. `GET /assets/...` gains two headers (decision 1).

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| First load | Compressed files | About 0.96 MB (brotli, headless); about 1.13 MB if a browser takes gzip only |
| Draws, triangles | None | 0 |
| `WorldPage.tsx` | About 20 more lines (242 now, limit 300) | none |

## Dependencies

- Nothing must merge first. S905 (the Menu), S104 and S108 also edit `WorldPage.tsx`: whichever merges second merges
  `main` in.
- No new library, service or env var.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S312-AC1 | unit, API | "S312-AC1: each script, style and model gets a smaller copy that unpacks to the same bytes" (Vitest); `test_s312_ac1_...`: br before gzip, q=0, none, type and cache kept, Vary, page and `/api/world` never encoded | a made-up `dist` folder |
| S312-AC2 | e2e phone | "S312-AC2: a cold phone load fetches 1.25 MB or less @phone" | sample town |
| S312-AC3 | unit, e2e phone | S301-AC3's tier tests, renamed | none |
| S312-AC4 | unit | "S312-AC4: ..." the kept S301-AC3 step tests, plus: 40/20 ms for 10 minutes makes three changes; steady 33.3 ms ends sharp and held; 45 ms everywhere ends sharp; the state survives the Plain view | made-up frame times |
| S312-AC5 | unit, e2e phone | "S312-AC5: 60, 90 and 120 Hz ticks", "resting after 2 s", "resting frames are not judged"; "S312-AC5: a still phone rests and a touch wakes it @phone" (`resting()`) | made-up ticks |
| S312-AC6 | unit, e2e | "S312-AC6: ..." wait, redraw, plain, hidden time; e2e with `WEBGL_lose_context`: given back; not given back, same hero spot; third loss opens the Plain view | sample town |
| S312-AC7 | unit, e2e phone | "S312-AC7: ..." exact numbers from a known list, "?" for unknown, the same path with and without the turn, copy refused; e2e: runs, lists, copies; a touch stops it | made-up frames |
| S312-AC8 | unit | "S312-AC8: the view does not turn under reduced motion" | none |
| S312-AC9 | manual | Faiz's line in `evidence.md` and the performance table | deployed app |

## Reviewers this plan needs

`constitution-auditor`; `player-checker` (T3 to T6); `economy-checker` is not needed: no value or price.

## Rollback

Revert the task's PR. T1 reverted sends plain files again; the squeezed copies are only build output.

## Risks and open questions

- If Railway's edge also compresses, it leaves an answer that already has `Content-Encoding` alone; T1's PR asks for a
  look at the live headers.
