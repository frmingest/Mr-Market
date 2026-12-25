# S112 tasks: A raven and a returns ring on the towers

Spec: `specs/112-raven-and-returns-ring/specification.md`, rev 1. Plan: `specs/112-raven-and-returns-ring/plan.md`.

## Tasks

One PR: T1 to T4 and T6. Alone: T5 (Faiz checks one).

- [x] S112-T1 The returns rule and the raven's rule (S112-AC1 unit half, S112-AC3, S112-AC4, S112-AC7) · after: none · 4 h
- [x] S112-T6 The reader's two tax lines and its new version (S112-AC3 input) · after: none · 2 h
- [x] S112-T2 The route, the practice marks and the queries (S112-AC1, S112-AC8) · after: T1, T6 · 3 h
- [x] S112-T3 The raven and the rings in the yard, inside the caps (S112-AC5, S112-AC9 yard half, S112-AC10) · after: T2, S314-T2 · 4 h
- [x] S112-T4 The lines on the card and in the Plain view (S112-AC2, S112-AC6, S112-AC9, S112-AC11) · after: T3 · 3 h
- [ ] S112-T5 [manual] Faiz checks one record; one `evidence.md` line, no name or amount (S112-AC12) · after: T4, S407-T8 · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S112-AC1 | T1, T2 | unit, API |
| S112-AC2 | T4 | unit, e2e |
| S112-AC3 | T1, T6 | unit |
| S112-AC4 | T1 | unit |
| S112-AC5 | T3 | unit, headless 3D |
| S112-AC6 | T4 | unit, e2e |
| S112-AC7 | T1 | unit |
| S112-AC8 | T2 | API |
| S112-AC9 | T3, T4 | unit, e2e |
| S112-AC10 | T3 | e2e |
| S112-AC11 | T4 | e2e |
| S112-AC12 | T5 | manual |

## Found while building

- T6: a report's two tax lines are kept out of `years_covered`, so a thin newer report never displaces a fuller older one.
- T3: the rings are square, as the keeps are, not the plan's 24 round segments. A round inner edge hid under each plinth's
  corners, and a square costs 8 triangles. Narrow water is 1.07 to 1.27 m: at 12 cm it read as a painted line.
- T3: the raven is three boxes and six flat pieces (legs, eye, tail, raised wings). Six boxes read as a gun.
- T3: all marks are one mesh: 32 ravens with 32 ditches are 3,008 triangles; 32 sets of posts are 1,280.
- T3: the misty desktop yard in a storm, every mark on, is at about 98,000 of 100,000 triangles (headless count).
- T3: a box of cargo in the north-west covers part of the rings of the fourth row's two west towers (25 towers or more).
- T3: with no server (`MM_FAKE_API`), the browser tests answer `/api/marks` from the backend's practice marks.
- T4: the card has about 30 fixed words with every line on it. On Mr Market's tower of the day his cart line adds 8, so
  that one card can reach about 38, over the 35 of the player standard. The spec's own lines were not shortened.
- T4: "How is this counted?" shows on a known record, and on an unknown one that has a report. With no report, or for a
  bank or a fund, there is nothing to open.
- T4: a company's land has its own Plain view, which does not carry these lines; its keep's card does.
