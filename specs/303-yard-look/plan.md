# S303 plan: The yard's look: a KayKit hero, a horizon, plants and a stall

| | |
|---|---|
| Spec | `specs/303-yard-look/specification.md`, rev 1 |
| Spec issue | #153 |

## In plain words

The yard loads five KayKit files that already sit in the repository: the hooded hero, the horizon, the forest
plants, the small props and the stall goods. The build turns each into a hashed file next to the app's code, so the
server needs no change and the licence texts never ship. The capsule and the bare yard draw first; models swap in
when they arrive, and a failed file just leaves the shapes.

Still pieces are joined by material: the dressing costs about 12 draws. Where each piece stands is one tested
data file, so nothing lands on a tower row, the spawn or a box.

Biggest risk: the hero's skinned outline (decision 6). Undo: revert the task PRs.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | Model files reach the browser as Vite `?url` imports of `public/models/*.glb` in one registry, `engine/assets/modelFiles.ts`. Vite hashes them into `dist/assets/`, which the server already serves (S901). `publicDir` stays off, so licence texts and unnamed files never ship | `publicDir` on; a new server route | `publicDir` on ships licence texts naming outside hosts (bundle scan); a route is needless backend work | C7, C9, 3D 12 |
| 2 | Loader: three's `GLTFLoader` (`three/examples/jsm`) through fiber's `useLoader`, one `Suspense` and error boundary per group (hero, horizon, plants and props, stall). No drei. Deliberate deviation from 3D 26 and 27: shapes stand in for the loading line, and a failed group shows no line, because dressing carries no fact | Add drei `useGLTF` | No new dependency; same loader underneath | C7, 3D 24, 26, 27 |
| 3 | `git mv` from `reuse-parts/frontend/src/engine/assets/`, provenance kept: `glbJson.ts`, `modelFit.ts`, `staticBatchLogic.ts`, `StaticBatch.tsx` with tests, `NodeClone.tsx`. `models3d.ts` becomes `modelFiles.ts`. T1 proves the `?url` route with a real `vite build` (`dist/assets/*.glb`, bundle scan, hook check) | Rewrite | Tested; the README says `git mv` | C3, C8 |
| 4 | Dressing plan `places/practice-yard/dressing.ts`, pure data: per piece the file, node, position, turn, scale and optional solid box. Fixed, so no seed (3D 44). Zones: horizon lines 30 and 44 m out, on a land plane; plants and props in the side strips (11.5 m to 19 m from the middle line) and the south corners; stall corner in the west strip; one tent in the east strip | Scatter by seed | A fixed list is easy to test against towers, spawn and boxes | 3D 30, 36 |
| 5 | `dressing.test.ts` proves AC3 to AC6: horizon outside 22 m on all four sides; inside pieces 1.2 m or lower (fitted node height times scale), stall and tent excepted; none within 1 m of S302's 32-tower rows, 3 m of the spawn, or on the two boxes; every piece over 0.6 m wide has a solid box; stall nodes from an allow-list of goods; flags blue or yellow; the plan reads no world answer (it imports nothing from `api/` or `world/`) | e2e only | Unit tests are exact and fast | C2, 3D 30, 36 |
| 6 | Hero `world/Hero.tsx`: the loaded scene used once (no clone), weapon nodes hidden, fitted to 1.6 m with `fitToHeight`. Outline: a second skinned mesh per visible part, sharing the skeleton, with a back-face basic material in the outline token colour, pushed 2 cm along the normal; both tiers. Desktop: the hero casts the shadow and the capsule is gone; phone keeps the blob shadow | Scaled copy (wrong on a skinned mesh); no outline | 3D 8 and 23 ask for an outline on characters on both tiers | 3D 8, 23 |
| 7 | Clip choice is pure, `world/heroClip.ts`: still and not reduced, `Idle` (one named loop, counted by `shared.loops`); moving below 2.5 m/s, `Walking_A`; at 2.5 m/s or more, `Running_A` (the 4 m/s walk reads as a jog). Under reduced motion, standing is a still pose with no loop; moving still plays the walking clip, because it follows the player's own input. One `AnimationMixer`, updated in `useFrame`, nothing allocated per frame | Always walk | Feet match the ground speed; rule 31 covers ambient loops | 3D 6, 31 |
| 8 | `world/Dressing.tsx` clones the plan's nodes and wraps each file's pieces in one `StaticBatch`: horizon 1 draw, plants 1, props 2, stall up to 5. Only the stall and the tent cast shadows, desktop only; horizon receives none | One draw per piece (about 60) | AC8 | 3D 9, 21 |
| 9 | Solid boxes from the dressing plan join the walker's boxes | Walk through | Walking through a barrel reads as a ghost | 3D 29 |
| 10 | The hook gains `models(): "loading" \| "drawn" \| "failed"`, a status id like `place` (3D 48 allows ids): "failed" if any group failed, "drawn" when every mounted group is in, "loading" otherwise or on a bad source. T1 updates the key-list tests | A count | e2e can wait for models; no fact | 3D 48 |
| 11 | Unused files go: `Mage.glb`, `Barbarian.glb` (the cart spec can restore them from git) and `town-palette.png` (no Kenney licence text). `CREDITS.md` and `docs/compliance/asset-licences.md` keep rows only for files present. T1 runs the colour audit on the five files | Leave them | 3D 10 to 12, 14 | C9 |
| 12 | S302 rev 2 (in T2): AC9 retired; `frontend/e2e/scene/towers.spec.ts` becomes S303-AC8 with caps 70 and 45 and waits for `models() === "drawn"` | Raise S302's caps | A changed criterion gets a new ID (C11) | C11 |

## Data and API

None. No table, no endpoint, nothing stored in the browser.

## Frontend and 3D

New pure modules with tests: `engine/assets/modelFiles.ts`, `modelFit.ts`, `staticBatchLogic.ts`,
`world/heroClip.ts`, `places/practice-yard/dressing.ts`. Drawing only: `world/Hero.tsx`, `world/Dressing.tsx`,
`engine/assets/StaticBatch.tsx`, `NodeClone.tsx`. `WorldPage.tsx` stays 300 lines or fewer.

**With the sample town (estimate, not measured).**

| Piece | Desktop | Phone |
|---|---|---|
| S302's yard and towers | 32 | 19 |
| Hero: 7 parts and 7 outlines, less the capsule's 4 | +10 | +10 |
| Hero shadow pass, less the capsule's 2 | +5 | 0 |
| Dressing (decision 8) and stall shadows | +12 | +9 |
| **Draws** | **about 59** of 70 | **about 38** of 45 |
| Triangles | about 45,000 of 100,000 | about 40,000 of 100,000 |
| Model bytes on first load | 1.81 MB of 2 MB | same |

## Dependencies

- S301 and S302 merged. No `ci.yml` change.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S303-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | Vitest; e2e | "the hero is fitted to 1.6 m, weapons hidden"; "the hook says models drawn" | hero file header |
| AC2 | Vitest; e2e | "rest, walk and run by speed; still under reduced motion"; "reduced motion counts no loop" | inline speeds |
| AC3 | Vitest | "horizon pieces stand outside 22 m on four sides"; "no fog or haze in the scene" | dressing plan |
| AC4 | Vitest | "inside pieces stay low and clear of rows, spawn and boxes"; "wide pieces are solid" | dressing plan, 32-tower layout |
| AC5 | Vitest | "the stall has goods, no money pieces, blue or yellow flags" | dressing plan, stall file header |
| AC6 | Vitest; e2e | "the plan imports no world answer"; "sample and empty towns dressed alike" | routed sample; real stack |
| AC7 | e2e | "held model files: shapes walk first"; "a blocked file leaves shapes, no line, no page error" | routed delay and abort |
| AC8 | headless 3D | "practice-yard with models and the sample town, desktop and phone"; "five model files, 2 MB or less" | routed sample town |
| AC9 | Vitest | "each loaded file has credits, licence, size limit, no compression"; "only the registry imports models; publicDir is off" | file headers, vite config |
| AC10 | manual | Faiz's walk, in `evidence.md` | deployed, sample mode |

## Reviewers this plan needs

`constitution-auditor` (rules 7, 8, 9); `player-checker` (look, budgets, reduced motion, phone). No `economy-checker`:
no number is computed. No new asset register row.

## Rollback

Revert the task PRs. Nothing is stored.

## Risks and open questions

1. The skinned outline (decision 6) may look thick on phone. Fallback: outline width by tier, judged at AC10.
2. The hero file keeps five clips it never plays (3D 13); stripping needs a new tool, so a later asset task does it.
3. 1.81 MB leaves 0.19 MB of the phone's first-load budget.
