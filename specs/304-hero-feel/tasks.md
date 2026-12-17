# S304 tasks: The hero moves with weight, and the view turns

Spec: `specs/304-hero-feel/specification.md`, rev 1. Plan: `specs/304-hero-feel/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S304-ACn: ...`. A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [x] S304-T1 The hero starts, stops and turns with weight (S304-AC1, S304-AC2) · after: none · 2 h · world-builder · #186
  - Velocity, `ACCEL`, `DECEL` and the wall rule in `engine/move/mover.ts`; `TURN_RATE` 24 (plan decisions 1, 2).
  - S301-AC2 unit tests reworded to measure at speed; S301-AC10 tests pass instant rates (decision 3).
- [x] S304-T2 Feet keep pace with the ground (S304-AC3) · after: T1 · 2 h · world-builder · #187
  - Measure both clips' own speed at 1.6 m with a throwaway script, deleted before review; `heroPace` and `RUN_FROM`
    1.4 in `world/heroClip.ts`; `timeScale` in `Hero.tsx`; S303-AC2's clip tests moved to 1.4 (decision 4). Measured numbers in the PR.
- [x] S304-T3 The view, its keys, and walking that follows it (S304-AC4, S304-AC5 keys, S304-AC7 keys, S304-AC8, S304-AC9) · after: T1 · 3 h · world-builder · #188
  - Pure `engine/camera/view.ts`, the view in `cameraOffset`, `rotateWish`; Q, E, R, F, + and - in the Walker;
    `shared.view` and its reset; hook key `view` and the `testHook.test.ts` key lists (decisions 5, 8 to 11).
  - e2e on desktop: keys turn the view, walking follows it, reload starts behind the hero.
- [x] S304-T4 Turn the view with the wheel button and scroll (S304-AC5, S304-AC7 wheel) · after: T3 · 2 h · world-builder · #189
  - `world/ViewControls.tsx` for the middle button and the wheel, browser scroll stopped (decision 6).
  - e2e on desktop: middle drag turns and tilts each way, the page does not scroll, scroll zooms.
- [x] S304-T5 Turn the view on the phone, and the hint (S304-AC6, S304-AC7 pinch, S304-AC10) · after: T4 · 3 h · world-builder · #190
  - Pure `engine/camera/viewGestures.ts` (decision 7); touch in `ViewControls.tsx`, `touch-action: none` on the
    canvas; `viewHintDesktop` and `viewHintPhone` words and the second hint line (decision 12).
  - e2e at 390 x 844 with touch: one finger turns while the stick walks; pinch zooms; the hint by tier.
- [x] S304-T6 Within budget from every side (S304-AC11) · after: T3 · 1 h · world-builder · #191
  - Scene test: turn with keys to four sides at the lowest tilt and furthest zoom; S303-AC8's caps each time.
    Measured numbers in the PR.
- [ ] S304-T7 Faiz walks and turns the view (S304-AC12) · manual, no code PR · after: T1 to T6, deploy · 0.5 h · #N
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S304-AC1 | T1 | unit |
| S304-AC2 | T1 | unit |
| S304-AC3 | T2 | unit |
| S304-AC4 | T3 | unit, e2e |
| S304-AC5 | T3, T4 | unit, e2e |
| S304-AC6 | T5 | e2e |
| S304-AC7 | T3, T4, T5 | unit, e2e |
| S304-AC8 | retired in rev 2 (S308-AC1) | |
| S304-AC9 | T3 | unit |
| S304-AC10 | T5 | unit, e2e |
| S304-AC11 | T6 | headless 3D |
| S304-AC12 | T7 | manual |
