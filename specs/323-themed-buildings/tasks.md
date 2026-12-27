# S323 tasks: Each tower shows its business

Spec: `specs/323-themed-buildings/specification.md`, rev 1. Plan: `specs/323-themed-buildings/plan.md`.

## Tasks

**Card PR:** T1 to T6: the business in words, to press and change. It needs no courtyard and can go first. **Scenes PR:** T7 to T10:
the nine scenes. Each goes against `main`, never stacked: the Scenes PR starts once the Card PR and S319's village are there.
Alone: T11 (Faiz looks). Each task writes its failing test first.

- [x] S323-T1 The table, its migration up, down and up, and its part in copy, delete and bring back (S323-AC4, S323-AC13) · after: none · 3 h
- [x] S323-T2 The weekend lookup: Yahoo's names table and its frozen-files hash (Faiz's click), the read, the job's last step, S407-AC11 revised, both registers and the Railway guide (S323-AC1, S323-AC2, S323-AC3, S323-AC14) · after: T1 · 4 h
- [x] S323-T3 The two routes, every refusal, and the proof that no fact moves (S323-AC4, S323-AC5) · after: T1 · 4 h
- [x] S323-T4 The card's button and panel, "How counted?", S112's two criteria revised, words counted (S323-AC5, S323-AC6) · after: T3 · 4 h
- [ ] S323-T5 The Plain view's line, keys, reader and phone, no counting by business, S302-AC8 revised (S323-AC8, S323-AC12) · after: T4 · 3 h
- [ ] S323-T6 Browser tests: a pick, a failed save, the practice town without the line (S323-AC5, S323-AC6, S323-AC12) · after: T2, T5 · 3 h
- [ ] S323-T7 The 32 patches as data, with the proof for all of them, the arch, field and people included if there (S323-AC9) · after: T6, S319-T11 · 3 h
- [ ] S323-T8 The scenes' file: nine kinds and the "?" stone, at most 400 triangles each, no water, coins, red or green, credit rows (S323-AC7, S323-AC8, S323-AC10) · after: T6, S319-T11 · 4 h
- [ ] S323-T9 Scenes drawn and solid beside their towers, following a pick, gone cleanly when the file fails (S323-AC5, S323-AC7, S323-AC8) · after: T7, T8 · 3 h
- [ ] S323-T10 Views past every scene, browser tests, no fetch in the yard, counts from every side (S323-AC7, S323-AC9, S323-AC10) · after: T9 · 4 h
- [ ] S323-T11 [manual] Faiz walks past his towers after a weekend run and runs the speed check twice (S323-AC15) · after: T10, deploy, the weekend run on Railway · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S323-AC1 | T2 | unit, integration |
| S323-AC2 | T2 | unit, integration |
| S323-AC3 | T2 | integration |
| S323-AC4 | T1, T3 | unit, API |
| S323-AC5 | T3, T4, T6, T9 | API, e2e |
| S323-AC6 | T4, T6 | unit, e2e |
| S323-AC7 | T8, T9, T10 | unit, e2e |
| S323-AC8 | T5, T8, T9 | unit |
| S323-AC9 | T7, T10 | unit, headless 3D |
| S323-AC10 | T8, T10 | headless 3D, e2e |
| S323-AC12 | T5, T6 | unit, e2e |
| S323-AC13 | T1 | unit, API |
| S323-AC14 | T2 | look (constitution-auditor) |
| S323-AC15 | T11 | manual |
