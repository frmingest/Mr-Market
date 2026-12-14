# S201 plan: A newcomer's first ten minutes

| | |
|---|---|
| Spec | `specs/201-first-ten-minutes/specification.md`, rev 2 |
| Spec issue | #202 |

## In plain words

A small pure "guide" module picks the one line from what the figure is next to and which steps are done. A line at the top of the yard shows it, with a Skip button beside it. Progress sits in one browser storage
key; nothing goes to the server. Browser tests walk the figure to a clear tower and a fog tower with held arrow
keys, then open the Plain view.

No new mesh, file type or library. Biggest risk: the walking tests can stall on a tower in the way (risk 1).
Undo: revert the task PRs; the stored key is then ignored.

## Decisions

| # | Decision | Options weighed | Why this one | Rule (C constitution, PX player-experience) |
|---|---|---|---|---|
| 1 | Pure module `places/practice-yard/guide.ts`. `GuideProgress = { done: Step[], skipped }`, steps `reach`, `read`, `findFog`, `fog`, `plain`. `observe(progress, seen)` takes `seen = { near: "none" \| "clear" \| "fog", wasNear, plainOpen }` and returns the next progress, the same object when nothing changed. `nextStep(progress, town, near)` returns one line key or null; `town = { status, anyClear, anyFog }` | Logic in the component | One unit case per AC17 row | C8, PX 8 |
| 2 | Rules of `observe`: `reach` when near is not none. `read` when `wasNear` was clear and near is no longer clear. `findFog` when near is fog. `fog` when `wasNear` was fog and near is no longer fog. `plain` when the Plain view opens, at any step; that ends the guide (AC17). `wasNear` lives in the component, never stored | Time on screen | Walking away is the act; no timer (C6) | C6 |
| 3 | Rules of `nextStep`, first match wins: skipped, `plain` done, or status not `ready`: null. Next to fog and `fog` not done: the fog line. First step not done, in order, skipping `read` when no tower is clear and both fog steps when none is fog: its line. All done: null | Strict order | Standing in fog teaches fog first, so "Height is size" is never said beside a fog tower, whose height is fixed (S302-AC4) | C2 |
| 4 | `nearKind(pos, placed)` in `world/nearestTower.ts`, built on `nearestTower` and `REACH`: the nearest tower's fog flag, or none. `townView` gains `anyClear` and `anyFog` from the layout. Loading, failed and empty come from the existing load state | A second distance rule | One "next to" | C8 |
| 5 | Storage, `places/practice-yard/guideStore.ts`: key `mm.guide`, value `{"v":1,"done":[...],"skipped":false}`. `parseGuide(raw)` is pure: null, bad JSON, another `v` or an unknown step gives a fresh start. `loadGuide` and `saveGuide` wrap `localStorage` in try and catch; a throw means "start fresh, keep it in memory". Written only when `done` or `skipped` changes | Session storage; a server field | Survives a reload; touches no owner data (C9) | C9 |
| 6 | `hud/GuideLine.tsx` draws: a `<p role="status" aria-live="polite">` with the line and a `<button>` "Skip" (`aria-describedby` the line), in one box at the top centre under the Practice badge. It hears from the frame loop (`world/NearWatch.tsx`, mounted after the walker) when what the figure stands next to changes, and draws the new line in that frame. A 4-a-second poll missed AC18's 0.5 s under load, and a 10-a-second one fell behind CI's software renderer (nightly #255). Hidden when the line is null; mounted only in the yard view, so the Plain page and the no-WebGL path show no guide | A card; a 3D plate | Fixed top region; 0 draws | PX 15, 27 |
| 7 | Skip is a native button: click, tap, and Enter or Space while it has focus. The guide adds no key listener, so no other key can skip. Skip is 44 px or more; focus outline from the system | A key for Skip | PX 7, 14 | PX 7, 14, 28 |
| 8 | No transition or animation on the line: it swaps text in place for everyone, so reduced motion needs no second path | A fade | Nothing to turn off | PX 23 |
| 9 | Words in `places/practice-yard/words.ts`, `yardWords.guide`: `reach`, `read`, `findFog`, `fog`, `plain`, `skip`, as AC17 writes them. Same lines on touch and desktop: none names a key. Snapshot file updated | A touch set | PX 14 | PX 17 to 19 |
| 10 | Voice test beside the words: each guide line 9 words or fewer, no digit, no single capital letter standing alone, no banned word (the existing lint list) | Reviewer only | Testable | C6, PX 19 |
| 11 | `WorldPage` passes `open === "plain"` and the town flags to `GuideLine`; it stays under 300 lines | A context | One wire | 3D 40 |
| 12 | e2e helper `e2e/support/walk.ts`: `walkTo(page, x, z)` holds arrow keys toward a spot (x first, then z), reading `figureAt` every 100 ms, release within 0.3 m, fail after 20 s without progress; walks run nightly (`@slow`). Targets come from `towerLayout` on `fixtures/worlds/sample-town.json`: the clear and fog towers nearest the start, approached from the start's side | A writable test hook | Hook stays read-only | 3D 48 |
| 13 | The tap script moves from `reuse-parts/frontend/e2e/journeys/taps.spec.ts` to `frontend/e2e/journeys/taps.spec.ts`; the seed's three rows go. Rows: "the guide" (walk steps, not counted, then a click on Plain view) and "Skip". A row step may be `walk`, which uses decision 12 and adds no tap | A second script | One script for all specs | PX 10 |

## Data

None on the server. One browser key, `mm.guide`, holds step names and a flag: no owner data, kept until the
browser clears it.

## API contracts

None.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `GuideLine.tsx`, `hud.css` | New HTML line and button | 0 draws |
| `nearestTower.ts`, `townView.ts` | `nearKind`, `anyClear`, `anyFog` | none |
| Yard screen words | 13 today at cold load; the guide adds 6 | risk 3 |

## Dependencies

- None to merge first. S304's keys and S101's cart can land before or after; the guide binds no key.
- New libraries or services: none. Settings Faiz sets: none.

## Test plan

| AC | Level | Test name (prefix `S201-ACn:`) | Fixture |
|---|---|---|---|
| AC1 | e2e | "the bare address draws the named yard after 0 taps" | sample town |
| AC15 | manual | a newcomer's words, in `evidence.md` | deployed |
| AC16 | e2e | "the first line shows within 10 s of scene ready" | sample town |
| AC17 | Vitest | one case per state: loading, failed, empty, skipped, each step, next to clear, next to fog, no fog, no clear tower, all done | inline |
| AC18 | e2e | "each line follows the walk within 0.5 s; no count" | `walkTo` |
| AC19 | e2e (also @phone) | "Skip by click and by Enter hides the guide for good" | reload |
| AC20 | e2e | "E, Q, R, F, Esc, Space, Enter and arrows do not skip" | keys |
| AC21 | e2e | "reload resumes at fog; skipped and finished show nothing" | seeded key |
| AC22 | Vitest; e2e | "bad stored values start fresh"; "one key written, no request carries it, blocked storage has no error" | request log, init script |
| AC23 | Vitest; e2e | "guide lines pass the voice test"; "the guide adds 6 words or fewer at cold load" | words; page text with and without a skipped key |
| AC24 | e2e (also @phone) | tap rows "the guide" and "Skip" | tap script |
| AC25 | e2e | "reduced motion: line swaps in place; live region, named button, visible focus" | `reducedMotion` |
| AC26 | Vitest; e2e | "nextStep gives one line or none"; "at most one guide line in every step" | inline; walk |

## Reviewers this plan needs

`constitution-auditor` (rules 6, 8, 9); `player-checker` (taps, words, phone, reduced motion, screen reader).
No `economy-checker`: no number.

## Rollback

Revert the task PRs; a stored `mm.guide` key is then ignored.

## Risks and open questions

1. Walking tests can stall against a tower between the start and the target. Decision 12 picks the nearest
   targets and fails loudly after 20 s; if it stalls in CI, the helper goes around (z first), not through a hook.
2. S304 makes walking follow the view. The view starts behind the hero at turn 0, so held arrows still move along
   the same axes in tests.
3. PX rule 20 caps a screen at 35 words. Today 13, the guide 6, S304's desktop hint about 17: about 36. S304's hint should shorten (a question for Faiz).
4. The stack's saved sign-in state must not carry `mm.guide`; T3 checks the saved state file holds no such key.
