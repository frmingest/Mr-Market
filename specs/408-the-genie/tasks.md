# S408 tasks: The Genie

Spec: `specs/408-the-genie/specification.md`, rev 1. Plan: `specs/408-the-genie/plan.md`.

## Tasks

Three PRs, each after the last is merged. **Constitution PR:** T1, alone (Faiz's click). **Genie PR:** T2 to T8 and T11, the first Faiz
sees: the lamp in the Menu, the panel, the wishes. Nothing is asked until he sets up the helper. **Courtyard PR:** T9, after S319's courtyard.
Alone: T10 (Faiz looks). Each task writes its failing test first, the hostile ones before any code that calls out.

- [x] S408-T1 The constitution: rule 4 awake, rule 9 lets public report figures into a question for a model on his own computer, the stack row names Ollama; answers #583 (setup) · after: this spec's merge · 1 h
- [x] S408-T2 The AI use record, then the facts: built from stored figures, with directions, no names, blind, fingerprinted (S408-AC3, S408-AC4) · after: T1 · 4 h
- [x] S408-T3 The question's wording, the answer's shape and the line check, hostile cases first (S408-AC7, S408-AC8) · after: T2 · 4 h
- [x] S408-T4 The table, asking and fetching without doubles; save, delete and bring back (S408-AC5, S408-AC9, S408-AC13) · after: T3 · 4 h
- [x] S408-T5 The helper's door with its key, hostile cases first; S901 rev 3 and its renamed tests (S408-AC9, S408-AC10, S408-AC13, S408-AC16) · after: T4 · 4 h
- [x] S408-T11 The helper file against a fake Ollama: stays home, reports while busy, each failure; registers and licences (S408-AC3, S408-AC9, S408-AC10) · after: T5 · 4 h
- [x] S408-T6 The three routes: who can be studied, a reading, a wish; off, signed out, sample town, logs, world unchanged (S408-AC2, S408-AC5, S408-AC11, S408-AC12) · after: T11 · 4 h
- [x] S408-T7 The lamp in the Menu, the Genie's picture, the panel with its three wishes, readings and each state's words (S408-AC1, S408-AC2, S408-AC5, S408-AC6, S408-AC7, S408-AC9, S408-AC10, S408-AC11, S408-AC14) · after: T6 · 4 h
- [x] S408-T8 The browser tests: wish, reading, hostile text, cold lamp, keys and phone; the setup steps for Faiz (S408-AC1, S408-AC5, S408-AC6, S408-AC8, S408-AC11, S408-AC14) · after: T7 · 4 h
- [ ] S408-T9 The brass lamp on its stand at x 8, z 33 in the courtyard (agreed with S319: clear of the path, cart and bell), opening the panel through the page, with counts; none in the sample town (S408-AC11, S408-AC15) · after: T8, S319-T8 · 4 h
- [ ] S408-T10 [manual] Faiz sets up the helper and has two companies studied; one `evidence.md` line, no names (S408-AC17) · after: T8, deploy, S407-T8 · 1 h

T2 fills `ai-use-record.md` section 3 first (a spec PR may change only `specs/`). T11 updates `third-party-register.md`, `data-map.md` and `docs/architecture.md`; T7 and T9 `asset-licences.md`. Freeze lines for the prompt, answer shape, `facts_v1.py`, `lines_v1.py` and `genie_lines_v1.py` go in the PR for Faiz.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S408-AC1 | T7, T8 | unit, e2e |
| S408-AC2 | T6, T7 | API, unit |
| S408-AC3 | T2, T11 | unit, API |
| S408-AC4 | T2 | unit |
| S408-AC5 | T4, T6, T7, T8 | API, e2e |
| S408-AC6 | T7, T8 | unit, e2e |
| S408-AC7 | T3, T7 | unit, API |
| S408-AC8 | T3, T8 | unit, API, e2e |
| S408-AC9 | T4, T5, T7, T11 | API, unit, Postgres |
| S408-AC10 | T5, T7, T11 | API, unit |
| S408-AC11 | T6, T7, T8, T9 | API, e2e |
| S408-AC12 | T6 | API |
| S408-AC13 | T4, T5 | API |
| S408-AC14 | T7, T8 | e2e |
| S408-AC15 | T9 | unit, headless 3D, e2e |
| S408-AC16 | T5 | API |
| S408-AC17 | T10 | manual |
