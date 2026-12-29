# S310 tasks: Keyboard and mouse controls as in Aladdin

Spec: `specs/310-aladdin-controls/specification.md`, rev 3. Plan: `specs/310-aladdin-controls/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S310-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`. Every ported constant block
carries its `// Source: Aladdin <path> at 7ced1af` line (plan decision 11).

- [x] S310-T1 The hero moves as in Aladdin (S310-AC1, S310-AC2, S310-AC9) · after: none · 3 h · world-builder
  - Speeds and `TURN_SHARE` in the mover, which drops its rates (velocity is the wish); the thin-wall test at 11 m/s (plan decision 1).
  - Field, modifier and release rules in the Walker's key handler (decision 3).
  - S304 rev 3 retires AC1 and AC2; S306 rev 2 retires AC1 to AC4 and AC6; their tests move to S310 IDs (decision 11).
  - e2e: `journeys/run.spec.ts` run against walk; a key held, then the window blurred, stands the hero.
- [x] S310-T2 The view and camera as in Aladdin (S310-AC4, S310-AC5, S310-AC13, S310-AC7, S310-AC8) · after: T1 · 4 h · world-builder
  - `view.ts` in radians and metres, keys, phone drag, wheel steps, `startDistance` (decision 4); `cameraFit.ts` offset, aim lift and follow; `CameraRig` at 60 degrees (decisions 5, 6); the hook's `view()` (decision 10).
  - S304 rev 4 retires AC5 to AC7 (AC8 went in rev 2); S308 rev 2 retires AC1; tests renamed; the middle-drag e2e goes, and the middle drag keeps S304's degrees a pixel, in radians, until T3 (decision 11).
  - S304-AC11's caps test and the arrival count move to the new view (decision 9); a 390x844 screenshot in the PR.
- [x] S310-T3 Click to capture the mouse and look (S310-AC3, S310-AC10) · after: T2 · 2 h · world-builder
  - `ViewControls.tsx` pointer lock, left drag and touch grace; middle button gone (decision 7).
  - `viewHintDesktop` is AC10's line; snapshot and words test (decision 8).
  - S304 rev 5 retires AC10 and AC12; tests renamed.
- [ ] S310-T4 Faiz plays it against Aladdin (S310-AC11) · manual, no code PR, exempt from the 1 to 4 h rule · after: T1 to T3, deploy · 0.25 h
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S310-AC1 | T1 | unit, e2e |
| S310-AC2 | T1 | unit |
| S310-AC3 | T3 | unit, e2e |
| S310-AC4 | T2 | unit |
| S310-AC5 | T2 | unit, e2e |
| S310-AC7 | T2 | unit, e2e |
| S310-AC8 | T2 | unit |
| S310-AC9 | T1 | unit, e2e |
| S310-AC10 | T3 | unit, e2e |
| S310-AC11 | T4 | manual |
| S310-AC12 | bug fix #343 | unit |
| S310-AC13 | T2, S319 | unit, e2e |

## Found while building

- After T1 to T3 the whole view stuttered (#343): the hero was drawn in 1/60 s jumps. AC12 and plan decision 12.
