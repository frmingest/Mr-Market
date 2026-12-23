# S403 tasks: One saved snapshot of every tower, each night

Spec: `specs/403-nightly-frames/specification.md`, rev 2. Plan: `specs/403-nightly-frames/plan.md`.

## Tasks

- [x] S403-T1 The frame shape and its pure builder: `frame_v1`, frame day, six facts from the world answer; the `frame_v1` freeze line, needing Faiz's click (S403-AC2, S403-AC3, S403-AC11, S403-AC13) · after: none · 3 h
- [x] S403-T2 The `world_frames` table, its migration and insert-only store, data-map row (S403-AC15) · after: T1 · 3 h
- [x] S403-T3 The nightly command: build, store once, sample-mode refusal, failure code, clean logs (S403-AC1, S403-AC5 job half, S403-AC6, S403-AC7 job half, S403-AC12) · after: T2 · 3 h
- [x] S403-T4 The two read routes, closed when signed out, watcher on reads, client types (S403-AC5 read half, S403-AC7 read half, S403-AC8, S403-AC9, S403-AC10) · after: T2 · 3 h
- [x] S403-T5 Railway schedule: `railway.jobs.json`, the entrypoint `job` branch, architecture section 9, the Railway register row and Faiz's setup steps; first live night in `evidence.md` (S403-AC14) · after: T3 · 2 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S403-AC1 | T3 | integration |
| S403-AC2 | T1 | unit |
| S403-AC3 | T1 | unit |
| S403-AC15 | T2 | integration, unit |
| S403-AC5 | T3, T4 | integration, API |
| S403-AC6 | T3 | integration |
| S403-AC7 | T3, T4 | integration, API |
| S403-AC8 | T4 | API |
| S403-AC9 | T4 | API |
| S403-AC10 | T4 | API |
| S403-AC11 | T1 | unit |
| S403-AC12 | T3 | unit |
| S403-AC13 | T1 | unit |
| S403-AC14 | T5 | manual |

## Found while building

- none yet
