# S102 tasks: Mr Market's four days at Pip's Lemonade

Spec: `specs/102-mr-markets-four-days/specification.md`, rev 1. Plan: `specs/102-mr-markets-four-days/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S102-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S102-T1 The four days as a practice file, their lines and the judge (S102-AC5; unit parts of S102-AC1, S102-AC2, S102-AC3, S102-AC4, S102-AC6, S102-AC7) · after: none · 2 h · world-builder
  - `places/practice-yard/fourDays.ts` and test: `LAST_WEEK`, `DAYS`, `dayLines`, `judge`, `opensFourDays` (plan decisions 1, 2).
  - `fourDays` words in `places/practice-yard/words.ts`, the words snapshot and a words test (decision 3).
- [ ] S102-T2 The four-days panel at Pip's tower and in the Plain view (S102-AC1, S102-AC2, S102-AC3, S102-AC4, S102-AC6, S102-AC7) · after: T1 · 3 h · world-builder
  - `hud/FourDaysPanel.tsx`, `hud/hud.css`; `hud/TowerCard.tsx` extra button; `world/WorldPage.tsx` (decisions 4, 5).
  - `plain/YardPlain.tsx`, `plain/PlainPage.tsx` (decision 6).
  - `e2e/journeys/four-days.spec.ts`: Plain view play and replay pre-merge, network and storage watched; the
    walk to Pip's card @slow; 390 x 844 touch.
- [ ] S102-T3 Faiz and a newcomer play the four days (S102-AC8) · manual, no code PR · after: T2, deploy · 0.25 h
  - Their lines in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S102-AC1 | T1, T2 | unit, e2e |
| S102-AC2 | T1, T2 | unit, e2e |
| S102-AC3 | T1, T2 | unit, e2e |
| S102-AC4 | T1, T2 | unit, e2e |
| S102-AC5 | T1 | unit |
| S102-AC6 | T1, T2 | unit, e2e |
| S102-AC7 | T1, T2 | unit, e2e |
| S102-AC8 | T3 | manual |

## Found while building

- None yet.
