# S112 tasks: A raven and a returns ring on the towers

Spec: `specs/112-raven-and-returns-ring/specification.md`, rev 3. Plan: `specs/112-raven-and-returns-ring/plan.md`.

## Tasks

One PR: T1 to T4 and T6. Alone: T5 (Faiz checks one).

- [x] S112-T1 The returns rule and the raven's rule (S112-AC1 unit half, S112-AC3, S112-AC4, S112-AC7) · after: none · 4 h
- [x] S112-T6 The reader's two tax lines and its new version (S112-AC3 input) · after: none · 2 h
- [x] S112-T2 The route, the practice marks and the queries (S112-AC1, S112-AC8) · after: T1, T6 · 3 h
- [x] S112-T3 The raven and the rings in the yard, inside the caps (S112-AC5, S112-AC9 yard half, S112-AC10) · after: T2, S314-T2 · 4 h
- [x] S112-T4 The lines on the card and in the Plain view (S112-AC2, S112-AC6, S112-AC9, S112-AC13 (retired in rev 3)) · after: T3 · 3 h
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
| S112-AC13 (retired in rev 3) | T4 | e2e |
| S112-AC12 | T5 | manual |
| S112-AC14 | T4 | unit, e2e |
| S112-AC15 | T4 | e2e |

## Found while building

- T6: a report's two tax lines are kept out of `years_covered`, so a thin newer report never displaces a fuller older one.
- T3: the rings are square, as the keeps are, not the plan's 24 round segments. A round inner edge hid under each plinth's
  corners, and a square costs 8 triangles. Narrow water is 12 cm; wide is 33 cm with a 10 cm pale bank, or the two looked alike.
- Review: unknown's posts are 0.75 m tall, 22 cm thick and 1.06 m out, with a dash before and behind. At 1.2 m they
  looked like stray blocks, and like the neighbour's.
- T3: the raven is three boxes and six flat pieces (legs, eye, tail, raised wings). Six boxes read as a gun.
- T3: all marks are one mesh: 32 ravens with 32 ditches are 3,008 triangles, with 32 sets of posts 3,136.
- S112-AC10, re-measured headless, every mark on, in a storm (worst side): desktop misty yard 97,751 of 100,000
  triangles with posts, 97,623 with ditches, 41 of 70 draws; full yard 83,279 and 46 draws. Phone 44 of 45 draws, 91,447 triangles.
- S111-AC10, re-measured the same way, no marks answered: desktop misty 96,023 and 41 draws, full 81,679 and 46;
  phone misty 89,719 and 39, full 75,375 and 44.
- Review: the north cargo pile lay on the rings of the fourth row's two west towers. S301's north box is now 4 by 2.5 m
  (was 3), drawn back from z = -7.5 to -7, and its crates stand one high. S309 rev 2 says so (AC6).
- T3: with no server (`MM_FAKE_API`), the browser tests answer `/api/marks` from the backend's practice marks.
- T4: a card with every line has 30 to 35 fixed words. On Mr Market's tower of the day his cart line adds 8: 38 with a
  known record, and up to 43 with an unknown one and its reason, as the spec log says. The why's own lines are not counted.
- T4: "How is this counted?" shows on a known record, and on an unknown one that has a report. With no report, or for a
  bank or a fund, there is nothing to open.
- T4: a company's land has its own Plain view, which does not carry these lines; its keep's card does.
