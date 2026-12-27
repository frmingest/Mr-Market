# S111 tasks: The storm bell

Spec: `specs/111-storm-bell/specification.md`, rev 1. Plan: `specs/111-storm-bell/plan.md`.

## Tasks

One PR: T1 to T4. Alone: T5 (Faiz rings it).

- [x] S111-T1 The storm price rule and its route (S111-AC5, S111-AC7 API half) · after: none · 3 h
- [x] S111-T2 The bell, its plate, its place and the places catalogue's line (S111-AC1) · after: S314-T2 · 2 h
- [x] S111-T3 The dark sky and the rain, inside the caps (S111-AC3, S111-AC10) · after: T2 · 4 h
- [x] S111-T4 The panel: falls, groups, prices, failure, Plain view and phone (S111-AC1 opening, S111-AC2, S111-AC4, S111-AC6, S111-AC7, S111-AC8, S111-AC9, S111-AC11) · after: T1, T3 · 4 h
- [ ] S111-T5 [manual] Faiz rings the bell; one `evidence.md` line, no names (S111-AC12) · after: T4, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S111-AC13 | T2, T4 | unit, e2e |
| S111-AC2 | T4 | unit, e2e |
| S111-AC3 | T3 | unit, headless 3D |
| S111-AC4 | T4 | unit, e2e |
| S111-AC5 | T1 | unit, API |
| S111-AC6 | T4 | e2e |
| S111-AC7 | T1, T4 | unit, API |
| S111-AC8 | T4 | unit |
| S111-AC9 | T4 | unit, e2e |
| S111-AC10 | T3 | e2e |
| S111-AC11 | T4 | e2e |
| S111-AC12 | T5 | manual |

## Found while building

- Draws, counted headless: one wall mesh in place of four saves 3 and the rain takes 1. The fullest phone yard goes from
  45 of 45 to 42, and 43 in a storm. The bell adds no draw in the real town and one in the practice town.
- `Daylight` and `SkyDome` hear of a storm through a React context, so a company's land draws them unchanged.
- While the panel is open the place's name and the walk hint stand on plates: black words on a dark yard were unreadable.
- The plan asks for the prices once, at the first ring. They are asked for at every ring instead, so a tab left open for
  days never shows an old price as fresh (AC5).
- A fresh price too small for the places shown gives no storm price, never 0.0000; its line says "no fresh price" too.
- A town that did not load says so in the panel. "No towers yet" is only for a town with none.
