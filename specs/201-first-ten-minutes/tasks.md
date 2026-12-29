# S201 tasks: A newcomer's first ten minutes

Spec: `specs/201-first-ten-minutes/specification.md`, rev 2. Plan: `specs/201-first-ten-minutes/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S201-ACn: ...`. A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S201-T1 The guide's rules, its stored key and its words (S201-AC17, S201-AC22 unit, S201-AC23 unit, S201-AC26 unit) · after: none · 3 h · world-builder · #215
  - Pure `places/practice-yard/guide.ts` (`observe`, `nextStep`) and `guideStore.ts` (`parseGuide`, `loadGuide`,
    `saveGuide`); `nearKind` in `world/nearestTower.ts`; `anyClear`, `anyFog` in `townView` (plan decisions 1 to 5).
  - `yardWords.guide` and the voice test; words snapshot updated (decisions 9, 10).
- [x] S201-T2 The guide line and Skip in the yard (S201-AC1, S201-AC16, S201-AC19, S201-AC20, S201-AC25) · after: T1 · 3 h · world-builder · #216
  - `hud/GuideLine.tsx`, its CSS, the wire in `WorldPage.tsx` (decisions 6 to 8, 11).
  - e2e: the first line within 10 s; Skip by click, Enter and phone tap; other keys do not skip; reduced motion,
    live region and focus.
- [x] S201-T3 Walking the guide in a browser, and coming back (S201-AC18, S201-AC21, S201-AC22 e2e, S201-AC26 e2e; also opening the Plain view early ends the guide) · after: T2 · 3 h · world-builder · #217
  - `e2e/support/walk.ts` (decision 12); the steps by the shortest route; reloads with a seeded key; request and
    storage log; blocked storage; the saved sign-in state holds no `mm.guide` (plan risk 4).
- [x] S201-T4 The tap script and the yard's word count (S201-AC23 e2e, S201-AC24) · after: T3 · 2 h · world-builder · #218
  - `taps.spec.ts` moved from `reuse-parts/` with the `walk` step and two rows (decision 13); the parked copy is
    deleted. e2e counts the guide's words at cold load. Tap counts in the PR.
- [ ] S201-T5 A stranger plays the yard (S201-AC15) · manual, no code PR · after: T1 to T4, deploy · 0.5 h · #N
  - One newcomer on a real phone, no help; their words go in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S201-AC27 | T2 | e2e |
| S201-AC15 | T5 | manual |
| S201-AC16 | T2 | e2e |
| S201-AC17 | T1 | unit |
| S201-AC18 | T3 | e2e |
| S201-AC19 | T2 | e2e |
| S201-AC20 | T2 | e2e |
| S201-AC21 | T3 | e2e |
| S201-AC22 | T1, T3 | unit, e2e |
| S201-AC23 | T1, T4 | unit, e2e |
| S201-AC24 | T4 | e2e |
| S201-AC25 | T2 | e2e |
| S201-AC26 | T1, T3 | unit, e2e |

## Found while building
