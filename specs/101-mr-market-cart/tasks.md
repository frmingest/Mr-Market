# S101 tasks: Mr Market's cart in the yard

Spec: `specs/101-mr-market-cart/specification.md`, rev 4. Plan: `specs/101-mr-market-cart/plan.md`.

## Tasks

- [x] S101-T1 Cart logic and words: which tower, which look, his lines, the weigh lines (S101-AC13, S101-AC19, S101-AC25, S101-AC28; unit parts of S101-AC1, S101-AC2, S101-AC29) · after: none · 3 h
- [x] S101-T2 The cart in the yard: figure, poses, props, spot, hook, draw cap (S101-AC1, S101-AC2, S101-AC29) · after: T1 · 4 h
- [x] S101-T3 The slate, "Weigh it" and the Plain view block (S101-AC5, S101-AC13, S101-AC28, S101-AC30) · after: T2 · 4 h
- [x] S101-T4 Quiet and failure: read-only, no live change, nothing opens, sample mode, unreachable (S101-AC12, S101-AC13, S101-AC15, S101-AC18, S101-AC22, S101-AC25, S101-AC26) · after: T3 · 3 h
- [ ] S101-T5 Look-and-judge: taps, phone fit, greyscale, playtest into `evidence.md` (S101-AC17, S101-AC21, S101-AC23) · after: T4 and a deploy · 1 h, Faiz and the playtester

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S101-AC1 | T1, T2 | unit, headless 3D |
| S101-AC2 | T1, T2 | unit, headless 3D |
| S101-AC5 | T3 | e2e |
| S101-AC12 | T4 | e2e |
| S101-AC13 | T1, T3, T4 | unit |
| S101-AC15 | T4 | e2e |
| S101-AC17 | T5 | manual |
| S101-AC18 | T4 | e2e |
| S101-AC19 | T1 | unit |
| S101-AC21 | T5 | manual |
| S101-AC22 | T4 | e2e |
| S101-AC23 | T5 | manual |
| S101-AC25 | T1, T4 | unit, e2e |
| S101-AC26 | T4 | e2e |
| S101-AC28 | T1, T3 | unit, e2e |
| S101-AC29 | T1, T2 | unit, headless 3D |
| S101-AC30 | T3; S316-T3 | unit, e2e |

## Found while building

- T1: the line and weigh-panel logic is `plain/cartLines.ts`, not `world/weighLines.ts`: the HUD may not import `world/` (lint boundary), and the Plain view shares it.
