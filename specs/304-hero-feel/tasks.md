# S304 tasks: The hero moves with weight, and the view turns

Spec: `specs/304-hero-feel/specification.md`, rev 1. Plan: `specs/304-hero-feel/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`S304-ACn: ...`. A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [ ] S304-T1 The hero starts, stops and turns with weight (S304-AC1, S304-AC2) · after: none · 2 h · world-builder · #N
  - Velocity, `ACCEL`, `DECEL` and the wall rule in `engine/move/mover.ts`; `TURN_RATE` 24 (plan decisions 1, 2).
  - S301-AC2 unit tests reworded to measure at speed; S301-AC10 tests unchanged and passing (decision 3).
- [ ] S304-T2 Feet keep pace with the ground (S304-AC3) · after: none · 2 h · world-builder · #N
  - Measure both clips' own speed at 1.6 m with a throwaway script, deleted before review; `heroPace` and `RUN_FROM`
    1.4 in `world/heroClip.ts`; `timeScale` in `Hero.tsx` (decision 4). Measured numbers in the PR.
- [ ] S304-T3 Turn the view with the wheel button and keys (S304-AC4, S304-AC5, S304-AC7, S304-AC8, S304-AC9) · after: T1 · 4 h · world-builder · #N
  - Pure `engine/camera/view.ts`, view in `cameraOffset`, `rotateWish`; `world/ViewControls.tsx` for the middle
    button and the wheel; Q, E, R, F, + and - in the Walker; `shared.view` and its reset; hook key `view`
    (decisions 5, 6, 8 to 11). Hook key-list tests updated.
  - e2e on desktop: middle drag turns, the page does not scroll, walking follows the view, scroll zooms, reload
    starts behind the hero.
- [ ] S304-T4 Turn the view on the phone, and the hint (S304-AC6, S304-AC7 pinch, S304-AC10) · after: T3 · 3 h · world-builder · #N
  - Pure `engine/camera/viewGestures.ts` (decision 7); touch in `ViewControls.tsx`, `touch-action: none` on the
    canvas; `viewHintDesktop` and `viewHintPhone` words and the second hint line (decision 12).
  - e2e at 390 x 844 with touch: one finger turns while the stick walks; pinch zooms; the hint by tier.
- [ ] S304-T5 Within budget from every side (S304-AC11) · after: T3 · 1 h · world-builder · #N
  - Scene test: turn with keys to four sides at the lowest tilt and furthest zoom; S303-AC8's caps each time.
    Measured numbers in the PR.
- [ ] S304-T6 Faiz walks and turns the view (S304-AC12) · manual, no code PR · after: T1 to T5, deploy · 0.5 h · #N
  - Faiz's look-and-judge line in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S304-AC1 | T1 | unit |
| S304-AC2 | T1 | unit |
| S304-AC3 | T2 | unit |
| S304-AC4 | T3 | unit, e2e |
| S304-AC5 | T3 | unit, e2e |
| S304-AC6 | T4 | e2e |
| S304-AC7 | T3, T4 | unit, e2e |
| S304-AC8 | T3 | unit, e2e |
| S304-AC9 | T3 | unit |
| S304-AC10 | T4 | unit, e2e |
| S304-AC11 | T5 | headless 3D |
| S304-AC12 | T6 | manual |
