# S107 tasks: Knock on a tower

Spec: `specs/107-knock-on-a-tower/specification.md`, rev 1. Plan: `specs/107-knock-on-a-tower/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S107-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S107-T1 The knock's choice and words (S107-AC3, S107-AC5, S107-AC8; unit parts of S107-AC1, S107-AC2, S107-AC6, S107-AC7) · after: none · 2 h · world-builder
  - `world/knockLogic.ts` and test: `knockTarget`, `knockCard` (plan decisions 1, 2, 8).
  - `data/words/knock.ts`, the words snapshot and words test (decision 3).
  - AC8 over `fixtures/worlds/sample-town.json` against `towerPlainLine`.
- [x] S107-T2 The plate and the card in the yard (S107-AC1, S107-AC2, S107-AC4, S107-AC6, S107-AC7) · after: T1 · 3 h · world-builder
  - `hud/KnockPlate.tsx`, `hud/TowerCard.tsx`, `hud/hud.css` (decisions 4, 5, 10).
  - `world/WorldPage.tsx`: near and open state, the hint line, the stick on a phone (decisions 6, 7).
  - `knocked()` in the hook, `hookBridge.ts`, the S301-AC8 key list (decision 9).
  - `e2e/journeys/knock.spec.ts`: desktop keys and click, 390 x 844 tap, network and storage watched.
- [ ] S107-T3 Faiz knocks on five towers (S107-AC9) · manual, no code PR · after: T2, deploy · 0.25 h
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S107-AC1 | T1, T2 | unit, e2e |
| S107-AC2 | T1, T2 | unit, e2e |
| S107-AC3 | T1 | unit |
| S107-AC4 | T2 | e2e |
| S107-AC5 | T1 | unit |
| S107-AC6 | T1, T2 | unit, e2e |
| S107-AC7 | T1, T2 | unit, e2e |
| S107-AC8 | T1 | unit |
| S107-AC9 | T3 | manual |

## Found while building

- hud/ may not import world/ (lint boundary), so the plate's own rules (`isKnockKey`, `knockLabel`) and the card's
  shape live in `hud/knockPlateLogic.ts`; `world/knockLogic.ts` writes cards in that shape (plan decisions 1 and 4).
- The knock walks are @slow (nightly): the nearest tower is 16 m from the start. The phone walk sets a 390 x 844
  touch screen itself, since the phone project skips @slow. Two quick pre-merge tests cover the start and the Plain view.
- The guide line covers the top of a phone screen, so the card and phone plate drop below it while it shows.
