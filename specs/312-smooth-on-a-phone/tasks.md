# S312 tasks: Smooth on a phone

Spec: `specs/312-smooth-on-a-phone/specification.md`, rev 1. Plan: `specs/312-smooth-on-a-phone/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S312-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml`. Only T2 edits `.claude/`: one sentence
in 3D rule 7.

- [x] S312-T1 Files travel small (S312-AC1, S312-AC2) · after: none · 3 h · engine-builder
  - `precompress.ts` and its test, `vite.config.ts`; `web/encoding.py`, `web/pages.py` and their tests; the phone load e2e (decisions 1, 2).
- [x] S312-T2 Sharpness settles (S312-AC3, S312-AC4) · after: none · 3 h · world-builder
  - `quality.ts`, `PerfProbe.tsx`, `hookBridge.ts`, `WorldPage.tsx`; S301 rev 3 (`specs/301-scene-shell/specification.md`) retires S301-AC3, and
    `quality.test.ts`, `tier.test.ts` and `e2e/journeys/yard.spec.ts` take the new IDs; 3D rule 7's exception; `pauseQuality` for the frames before the models (decisions 3, 4, 6).
- [x] S312-T3 A resting phone draws half as often (S312-AC5) · after: T2 (both edit `quality.ts` and `PerfProbe.tsx`) · 3 h · world-builder
  - `pace.ts` and its test, `Pace.tsx`, the pause while resting, `WorldPage.tsx`, `hookBridge.ts`, `testHook.ts` with `resting()` (decisions 5, 6).
- [x] S312-T4 A lost picture comes back (S312-AC6) · after: T3 (a lost picture pauses the judging) · 3 h · world-builder
  - `lostPicture.ts` and its test, `useLostPicture.ts`, the line in the shell words, `WorldPage.tsx`, the pause while lost in `PerfProbe.tsx`; e2e (decision 7).
- [x] S312-T5 The speed check's rules and route (S312-AC7, S312-AC8) · after: T4 (a rest or a loss changes the run) · 3 h · world-builder
  - `speedCheck.ts` and its test, `SpeedRunner.tsx` (decision 8).
- [x] S312-T6 The speed check on the screen (S312-AC7) · after: T5 · 3 h · world-builder
  - `SpeedCheck.tsx`, `DevOverlay.tsx`, `WorldPage.tsx`, the CSS and words, `docs/3d/perf-table.md`; e2e (decisions 8 to 10).
- [ ] S312-T7 Faiz runs it on his phone (S312-AC9) · manual, no code PR, exempt from the 1 to 4 h rule · after: T1 to T6, deploy · 0.25 h
  - Faiz's line in `evidence.md`, and his numbers in the performance table.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S312-AC1 | T1 | unit, API |
| S312-AC2 | T1 | e2e |
| S312-AC3 | T2 | unit, e2e |
| S312-AC4 | T2 | unit |
| S312-AC5 | T3 | unit, e2e |
| S312-AC6 | T4 | unit, e2e |
| S312-AC10 | T5, T6 | unit, e2e |
| S312-AC8 | T5 | unit |
| S312-AC9 | T7 | manual |

## Found while building

- Nothing yet.
