# S314 tasks: People in the yard

Spec: `specs/314-people-in-the-yard/specification.md`, rev 1. Plan: `specs/314-people-in-the-yard/plan.md`.

## Tasks

One PR: T1 to T3. Alone: T4 (Faiz looks).

- [x] S314-T1 The people's file, their places and the drawing, with the credit rows, the colour audit, the places catalogue's line, S303 rev 2 (six model files) and the caps measured (S314-AC1, S314-AC2, S314-AC5, S314-AC6) · after: none · 4 h
- [x] S314-T2 What is near and what is open moves out of the page; the plate knows a person (S314-AC3 plate half) · after: T1 · 3 h
- [x] S314-T3 The lines, the talk panel and the Plain view's buttons (S314-AC3, S314-AC4, S314-AC7) · after: T2 · 3 h
- [ ] S314-T4 [manual] Faiz walks past and talks; one `evidence.md` line (S314-AC8) · after: T3, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S314-AC1 | T1 | unit, headless 3D |
| S314-AC2 | T1 | unit |
| S314-AC3 | T2, T3 | unit, e2e |
| S314-AC4 | T3 | unit |
| S314-AC5 | T1 | unit, e2e |
| S314-AC6 | T1 | e2e |
| S314-AC7 | T3 | e2e |
| S314-AC8 | T4 | manual |

## Found while building

- T1: S314-AC6 is not met in one yard. Desktop, everything in mist: 103,251 triangles at the start view. The same yard
  without people is 98,454, so the four may add only 1,546. The plan's cut to 1,200 a figure is made and does not
  close it. Needs a spec or plan revision.
- T1: the Partner stands on the straight way from the start's west side to the marketplace. S109's browser walk ran
  into him, and now goes up the path first. A player slides round him.
