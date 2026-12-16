# S310 tasks: Keyboard and mouse controls as in Aladdin

Spec: `specs/310-aladdin-controls/specification.md`, rev 1. Plan: `specs/310-aladdin-controls/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S310-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [ ] S310-T1 The hero moves as in Aladdin (S310-AC1, S310-AC2, S310-AC9) · after: none · 3 h · world-builder
  - Speeds, turn rate and `INSTANT` rates in the mover and Walker (plan decision 1); field, modifier and release rules (decision 3).
  - S304 rev 2 retires AC1 and AC2; S306 rev 2 retires AC1 to AC4; their tests move to S310 IDs (decision 11).
  - e2e: `journeys/run.spec.ts` run against walk; a key held then the window blurred stands the hero.
- [ ] S310-T2 The camera and view as in Aladdin (S310-AC5, S310-AC6, S310-AC7, S310-AC8) · after: T1, S308-T1 · 4 h · world-builder
  - `view.ts` in radians and metres, wheel steps, `cameraFit.ts` offset, aim lift and follow, `CameraRig` at 60 degrees, the hook's `view()` (decisions 4, 5, 6, 10).
  - S304 rev 3 retires AC7; S308 rev 2 retires AC1; tests renamed. S304-AC11's caps test moves to the new lowest, furthest view (decision 9).
  - e2e: `journeys/view.spec.ts`, `view-phone.spec.ts`, `scene/towers.spec.ts`.
- [ ] S310-T3 Click to capture the mouse and look (S310-AC4, S310-AC10) · after: T2 · 2 h · world-builder
  - `ViewControls.tsx` pointer lock and left drag, middle button gone (decision 7); `viewHintDesktop` words, snapshot (decision 8).
  - S304 rev 4 retires AC5 and AC10; tests renamed.
- [ ] S310-T4 Space jumps (S310-AC3) · after: T2 · 2 h · world-builder
  - `jump` key, mover `y`, `vy`, gravity and landing, Walker and blob shadow, camera focus height (decisions 2, 3, 6).
- [ ] S310-T5 Faiz plays it against Aladdin (S310-AC11) · manual, no code PR, exempt from the 1 to 4 h rule · after: T1 to T4, deploy · 0.25 h
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S310-AC1 | T1 | unit, e2e |
| S310-AC2 | T1 | unit |
| S310-AC3 | T4 | unit, e2e |
| S310-AC4 | T3 | unit, e2e |
| S310-AC5 | T2 | unit |
| S310-AC6 | T2 | unit, e2e |
| S310-AC7 | T2 | unit, e2e |
| S310-AC8 | T2 | unit |
| S310-AC9 | T1 | unit, e2e |
| S310-AC10 | T3 | unit, e2e |
| S310-AC11 | T5 | manual |

## Found while building

- None yet.
