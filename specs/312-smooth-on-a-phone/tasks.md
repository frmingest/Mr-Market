# S312 tasks: Smooth on a phone

Spec: `specs/312-smooth-on-a-phone/specification.md`, rev 1. Plan: `specs/312-smooth-on-a-phone/plan.md`.

## Tasks

One task is one branch and one PR against `main`. Each starts with its failing test, named `S312-ACn: ...`.
A box is ticked in the task's own PR. No task edits `ci.yml` or `.claude/`.

- [ ] S312-T1 Files travel small (S312-AC1, S312-AC2) · after: none · 3 h · engine-builder
  - `precompress.ts` and its test, `vite.config.ts`; `web/encoding.py`, `web/pages.py` and their tests; the phone load e2e (decisions 1, 2).
- [ ] S312-T2 Sharpness settles (S312-AC3, S312-AC4) · after: none · 3 h · world-builder
  - `quality.ts`, `PerfProbe.tsx`, `hookBridge.ts`; S301 rev 3 retires S301-AC3 and its tests take the new IDs (decisions 3, 4).
- [ ] S312-T3 A resting phone draws half as often (S312-AC5) · after: T2 (both edit `quality.ts` and `PerfProbe.tsx`) · 3 h · world-builder
  - `pace.ts` and its test, `Pace.tsx`, `pauseQuality` (decisions 5, 6).
- [ ] S312-T4 A lost picture comes back (S312-AC6) · after: T2 (the level must survive a fresh drawing) · 3 h · world-builder
  - `lostPicture.ts` and its test, `LostPicture.tsx`, the line in the shell words; e2e (decision 7).
- [ ] S312-T5 The speed check (S312-AC7, S312-AC8) · after: T3, T4 (a rest or a loss changes the run) · 4 h · world-builder
  - `speedCheck.ts` and its test, `SpeedRunner.tsx`, `SpeedCheck.tsx`, `docs/3d/perf-table.md` (decisions 8 to 10).
- [ ] S312-T6 Faiz runs it on his phone (S312-AC9) · manual, no code PR, exempt from the 1 to 4 h rule · after: T1 to T5, deploy · 0.25 h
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
| S312-AC7 | T5 | unit, e2e |
| S312-AC8 | T5 | unit |
| S312-AC9 | T6 | manual |

## Found while building

- Nothing yet.
