# S318 tasks: The yard follows the time of day

Spec: `specs/318-time-of-day/specification.md`, rev 1. Plan: `specs/318-time-of-day/plan.md`.

## Tasks

One PR: T1 to T3. Alone: T4 (Faiz looks).

- [x] S318-T1 The four lights, the mixing and the storm as a share of the light, pure and tested (S318-AC1, S318-AC2, S318-AC3, S318-AC6, S318-AC7) · after: S317-T3 · 4 h
- [x] S318-T2 The sky, sun and windows follow the clock, with S309 rev 3 and the pinned hour for tests (S318-AC2, S318-AC4, S318-AC7, S318-AC8) · after: T1 · 3 h
- [x] S318-T3 The browser tests: every fact in every light, counts, nothing sent (S318-AC3, S318-AC4, S318-AC5, S318-AC8, S318-AC9) · after: T2 · 3 h
- [ ] S318-T4 [manual] Faiz opens the yard by day and after 18:00; one `evidence.md` line (S318-AC10) · after: T3, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S318-AC1 | T1 | unit |
| S318-AC2 | T1, T2 | unit |
| S318-AC3 | T1, T3 | unit, headless 3D |
| S318-AC4 | T2, T3 | unit, headless 3D |
| S318-AC5 | T3 | headless 3D, unit |
| S318-AC6 | T1 | unit |
| S318-AC7 | T1, T2 | unit |
| S318-AC8 | T2, T3 | unit, e2e |
| S318-AC9 | T3 | e2e |
| S318-AC10 | T4 | manual |
