# S302 plan: The world's towers drawn, and Practice when the town is made up

| | |
|---|---|
| Spec | `specs/302-world-towers/specification.md`, rev 1 |
| Spec issue | #96 |

## In plain words

The yard asks the server for the world once when it opens and stands one box-shaped tower per company on the
open ground north of the two boxes, eight to a row. Height comes from the size word the server sends, colour
from the wall word. Unknowns are a grey see-through box at one fixed height. "Practice" sits on screen, and
heads the Plain view, whenever the server says the town is made up.

The browser never computes a size or a wall: it only maps words to looks. Thirty towers cost about 8 draw
calls, not 30, because each look is drawn in one batch.

Browser tests will feed the sample town from S402's checked-in copy once S402-T4 merges, so CI needs no second
server and no `ci.yml` change.

Biggest risk: more than 32 companies do not fit the rows; the rest go to the Plain view with one line (risk 1).
Undo: revert the task PRs.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, 3D 3d-world standard) |
|---|---|---|---|---|
| 1 | Towers stand in the yard (Faiz's card, 2026-12-09), in rows of 8 on a 2.8 m pitch, rows 2.8 m apart from z = -17 southward (1 m clear between fog hazes; review finding), footprint 1.6 m square. Four rows hold 32 and stay clear of the north box (z -7.5 to -4.5). Order is the answer's order. Past 32, `towerLayout` returns the overflow count and the yard shows one plain line (AC1) | A new town place (D-001); a circle | Faiz chose (clarification 2); rows read in Plain-view order | D-001 |
| 2 | Heights by size word: great 6 m, medium 4 m, small 2.5 m, tiny 1.5 m. Fog (size unknown or wall unsurveyed) is 3 m, a fixed height between small and medium, so it is never the shortest and never tiny. S401 sends a stale price as an unknown size with its reason (S401-AC3), so stale is fog with no browser check | Height from share | The browser holds no rule (S401-AC4); words only | C1, C2 |
| 3 | Wall looks: seven new colour tokens in `gameTokens.ts` (`wallBasalt`, `wallGranite`, `wallBrick`, `wallTimber`, `wallRotted`, `wallNotApplicable`, `fog`); fog is the fog token at 0.55 opacity, a box 1.8 m square and 3 m tall (decision 2). Unsurveyed draws as fog. A unit test proves the seven are distinct | Textures | No files (S301 scope) | 3D 17, C8 |
| 4 | One `InstancedMesh` per look (6 wall looks plus fog), one matrix and count set when the answer arrives; nothing allocates in `useFrame`. Desktop towers cast shadows, phone towers do not | One mesh per tower | 30 towers in about 7 draws plus the shadow pass (AC9: 40 desktop, 25 phone) | 3D 1, C8 |
| 5 | Towers are colliders: `towerLayout` returns mover boxes that join the yard's boxes, so the figure walks around them | Walk through | A tower that lets you through reads as a ghost | C8 |
| 6 | `api/world.ts` fetches `/api/world` once, same-origin, typed by S401-T6's `types.gen.ts`. A pure `worldLoad.ts` state: loading, ready(answer), failed, signedOut. Failure or a 10 s timeout retries once in memory, then failed; 401 reloads the page, so the server serves the sign-in page (S301 decision 5). Nothing is stored or cached; no older answer is drawn | Poll; keep the last answer | AC6; nothing stored (S301 decision 13) | C2 |
| 7 | The hook gains `towerCount(): number \| null` (null before the answer). No names, sizes or walls on the hook, so it still holds no fact (S301-AC8) | Full tower list on the hook | AC1 without breaking S301-AC8 | C8 |
| 8 | A pure `nearestTower(position, layout, 2)` picks a tower within 2 m; a HUD line shows its reason when it is fog. One polite announcement per tower reached | Raycast; hover | Works with keys and stick; distance from the tower's edge; unit-tested | C2, C8 |
| 9 | `hud/PracticeBadge.tsx` shows "Practice" when `mode === "sample"`, in the yard and the Plain view; the canvas name gains "Practice". Words in `data/words/shell.ts`, linted | Only on the Plain page | ET-12: never mistaken for real | C6 |
| 10 | Plain view: `plain/TownPlain.tsx` lists one line per tower (name, size word, wall word, wall reason; unknown with reason); with no towers, S301's "Nothing here yet" and the answer's note; a failed answer, "The town could not be fetched" | A table | Screen readers read lines in order | C2 |
| 11 | Browser tests for sample mode fulfil `/api/world` with `fixtures/worlds/sample-town.json` (S402-T4) through Playwright's request routing; the real stack's empty town covers AC7; an aborted route covers AC6 | A second server in sample mode | No `ci.yml` change (another task owns it); S402's own tests cover the server side | C10 |

## Data and API

None new. Reads `GET /api/world` (S401-AC1); stores nothing in the browser.

## Frontend and 3D

Pure modules with tests beside them: `world/towerLayout.ts` (positions, heights, look per tower, colliders),
`world/towerLooks.ts` (word to look), `world/nearestTower.ts`, `api/world.ts`, `world/worldLoad.ts`. Drawing
only: `world/Towers.tsx` (instanced meshes), `hud/PracticeBadge.tsx`, `hud/TowerReason.tsx`,
`plain/TownPlain.tsx`. `WorldPage.tsx` stays 300 lines or fewer.

**Draw calls with the sample town (estimate, not measured).**

| Piece | Desktop | Phone |
|---|---|---|
| S301's empty yard | 19 | 12 |
| Tower looks in use (up to 7 batches) | 7 | 7 |
| Their shadow pass | 6 | 0 |
| **Draws** against budget | **32** of 150 | **19** of 100 |
| Triangles (12 per box, 30 towers) | about 2,900 of 200,000 | about 2,000 of 100,000 |

## Dependencies

- S401-T5 (#112) and S401-T6 (#114, `types.gen.ts`) are merged. Still first: S402-T4 (`fixtures/worlds/sample-town.json`) for T3 to T6;
  S401-T7's lint (S401-AC4) guards `src/world` once it merges.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S302-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | e2e journeys; Vitest | "the hook counts 30 towers in the sample town"; "past 32, the overflow count" | routed sample town |
| AC2 | Vitest | "heights rise great, medium, small, tiny; equal words equal heights" | inline words |
| AC3 | Vitest | "each wall word has its own look; tokens are distinct" | inline words |
| AC4 | Vitest | "unknown size or unsurveyed wall is fog at 3 m"; "a stale-reason tower is fog"; "the reason shows within 2 m of the edge" | inline words |
| AC5 | e2e journeys, phone | "Practice shows in sample mode, yard and Plain view"; "never in real mode" | routed sample; real stack |
| AC6 | Vitest; e2e | "pending, one retry, 10 s timeout, then failed; 401 is signed out"; "an aborted answer shows the plain line in the yard and the Plain view" | routed abort |
| AC7 | e2e journeys | "an empty town shows the note line" | real stack, empty |
| AC8 | e2e journeys | "the Plain view lists every tower in order, unknowns with reasons" | routed sample town |
| AC9 | scene | "practice-yard with the sample town, desktop and phone" | routed sample town |
| AC14 | e2e journeys | "the Plain view lists every tower" (replaces AC8, rev 5) | routed sample town |
| AC10 | manual | Faiz's walk, in `evidence.md` | deployed, sample mode |

## Reviewers this plan needs

`constitution-auditor` (rules 1, 2, 8); `player-checker` (towers, Practice, Plain view, budgets); `economy-checker`
is not needed: no number is computed, only words mapped to looks. No compliance register change.

## Rollback

Revert the task PRs. Nothing is stored, so no data needs undoing.

## Risks and open questions

1. More than 32 towers do not fit four rows clear of the box. The sample town has 30; Sprint 4's lands replace the
   rows. Until then the rest are listed only in the Plain view (AC1).
2. Fog over a tower that also has a known size: the wall is unsurveyed but the size is known. Decision 2 draws fog,
   so unknown wins; the Plain view still says the size.
3. S401-T7's lint bars `src/world` from amount comparisons; this plan compares words only.
