# S309 plan: A yard that looks lived in

| | |
|---|---|
| Spec | `specs/309-yard-lived-in/specification.md`, rev 3 |
| Spec issue | #292 |

## In plain words

Three small changes, one task each. A sky ball round the yard, coloured by height from a pure function, plus a warm
sun colour. Grass tufts and pebbles placed by a fixed hash on a 2.5 m grid, skipped in the clear zones, and joined
into the plants batch the yard already draws. The two plain boxes become lists of crates, barrels and sacks drawn in
the props batch, with the plain boxes as that batch's fallback. No new file, library, word or stored value.

Biggest risk: triangles and draws. A throwaway prototype (not in git) counted 38 desktop and 37 phone draws and about
73,000 triangles headless (unverified) at the lowest tilt, against 70, 45 and 100,000. Undo: revert the task PR;
nothing is stored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | `world/skyLook.ts`: `SKY` (radius 150, 32 by 16 segments, curve 0.45) and `skyShade(y, radius)` = clamp(y / radius, 0, 1) ^ 0.45: 0 at and below the horizon, 1 overhead; a bad radius gives 0. `world/SkyDome.tsx` builds the sphere once with vertex colours lerped from token `skyHorizon` to `skyTop`, `meshBasicMaterial` on the back side, no depth write, no fog, not tone-mapped, `renderOrder -1`, not culled. The dome stands on the camera each frame (a position copy, no allocation), so radius 150 always fits inside the 200 m far plane: a far zoom on a tall phone puts the camera about 65 m from the centre, too far for a fixed dome. Sun: token `sunWarm` on the directional light, intensity `SUN.intensity` 1.5 (was 1.4) to offset the warm tint, exported from `skyLook.ts` and tested; position, shadow and hemisphere light unchanged. The background colour stays as the fallback behind the dome | A sky shader; drei `Sky` (drei is not installed); an HDR texture | One draw, no library, no file, pure shade tested | C7, C8, 3D 17 |
| 2 | `places/practice-yard/dressing.ts`: `GROUND_SCATTER`, built once from a fixed hash (`cellHash(ix, iz, salt)`, no `Math.random`, no seed) on a 2.5 m grid out to 18.6 m from the centre. The scatter deliberately ignores `?seed` (3D 44), as S307's ground does: it is the same on every load, and a test builds it twice and compares. A cell is kept when its hash is 0.5 or less; it holds one to three pieces 0.4 m apart, jittered up to 0.7 m. Pieces: `grass_1_a` (scale 1.6), `grass_2_a` (1.2), `rock_2_a` (1.4), from `forest.glb`. `scatterClear(x, z)` holds the clear zones of AC2; `TOWER_ROWS_CLEAR` is the 32-tower rows plus 1.4 m, as a fixed rectangle, because the ESLint folder boundary bars `places/` from importing `world/` (`frontend/eslint.config.js`, line 12); a test in `world/` checks it against `towerLayout`. The scatter joins `DRESSING`, so S303-AC4's tests (inside the wall, under 1.2 m, clear of the rows, spawn and boxes) check it too. No piece is solid (all are 0.6 m wide or less) | A per-frame instanced mesh; a seed; scatter on phone only half | The plants batch already draws `forest.glb`'s one material: no new draw. About 110 pieces at 12 to 44 triangles | C2, C8, 3D 9, 21, 44 |
| 3 | `dressing.ts`: `CARGO`, the two piles as props pieces at offsets from each `yardPlan.colliders` box: `crate_A_big` (0.95 m at scale 4.5), `crate_B_small`, `barrel`, `sack`, some stacked one crate high. `CARGO` is not in `DRESSING` (S303-AC4 keeps everything off the boxes); `world/Dressing.tsx` draws `DRESSING` and `CARGO` grouped by file, so cargo joins the props batch. On desktop only the big crates cast a shadow, as the boxes did; barrels, sacks and small crates cast none (3D 9). `Dressing` takes a `boxes` node: the props group's `ModelGuard` fallback, so the plain boxes draw while the file loads or after it fails. `YardScene.tsx` draws only the four walls itself | Remove the boxes; one big crate per box; a separate guard for cargo | Same colliders, so walking is unchanged; one fewer draw than today (the two box meshes go) | C8, 3D 21, 26, 30 |
| 4 | AC4 is checked by S304-AC11's four-side counts in `e2e/scene/towers.spec.ts`; T3 adds `S309-AC4` to those two test names. S308-T1 edits other lines of the same file; whichever merges second merges `main` in first | A new e2e file with its own four-side walk | CI's e2e shard is near its time limit; one walk counts both | C11 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| Sky dome | New, 1 mesh, about 1,000 triangles | +1 draw |
| Scatter | In the plants batch | 0 draws; about 3,000 to 5,000 triangles |
| Cargo piles | In the props batch; plain boxes drawn only as fallback | -2 draws; about 3,500 triangles |
| Tokens | `skyTop`, `skyHorizon`, `sunWarm` | none |

No new asset, so no licence row; every piece passed the colour audit in S303.

## Dependencies

- Builds on S303 and S307. S308's tasks touch the start view, haze and crowns, and `towers.spec.ts` lines that T3 does not.
- No new library, service or env var.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S309-AC7 | unit | "S309-AC7: the sky is pale at and below the horizon and blue overhead", "S309-AC7: shade only rises with height", "S309-AC7: the dome stands on the camera and sits inside its far plane", "S309-AC7: sky and sun colours are tokens and the sun is 1.5" in `world/skyLook.test.ts` | none |
| S309-AC2 | unit | "S309-AC2: ..." in `places/practice-yard/scatter.test.ts` (count 60 to 160, the same twice, every clear zone, size and no solid) and `world/scatterRows.test.ts` (clear of the 32-tower rows by 1.4 m) | `glbJson` sizes |
| S309-AC6 | unit, e2e | "S309-AC6: every cargo piece is inside its box and at most 2 m tall", "S309-AC6: the colliders are S301's boxes" in `places/practice-yard/cargo.test.ts`; e2e "S309-AC6: with the props file failing the yard draws and the figure still stops at the box" in `e2e/journeys/models.spec.ts` | sample town |
| S309-AC4 | e2e | S304-AC11's four-side tests, renamed "S304-AC11, S309-AC4: ..." | sample town |
| S309-AC5 | manual | Faiz's line in `evidence.md` | deployed app |

## Reviewers this plan needs

`constitution-auditor`; `player-checker` (sky, grass, piles, counts). No `economy-checker`: no number.

## Rollback

Revert the task PRs. Nothing is stored; nothing to migrate.

## Risks and open questions

- Grass near the camera at low tilt is big on screen; Faiz judges at AC5. Scale is one constant per piece.
- The sky could read as a mood if it changed with one: it never does (AC7). It follows the hour only (S318).
