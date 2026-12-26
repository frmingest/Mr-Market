# S317 tasks: Towers of stone, brick and wood

Spec: `specs/317-towers-of-stone/specification.md`, rev 1. Plan: `specs/317-towers-of-stone/plan.md`.

## Tasks

One PR: T1 to T3. Alone: T4 (Faiz looks).

- [ ] S317-T1 The table of patterns, the rule and the windows, pure and tested (S317-AC1, S317-AC2, S317-AC3, S317-AC4, S317-AC5) · after: none · 4 h
- [ ] S317-T2 The towers draw it, in the yard and on a land (S317-AC1, S317-AC2, S317-AC7) · after: T1 · 3 h
- [ ] S317-T3 The browser tests: rule against picture, counts, a changed word (S317-AC1, S317-AC4, S317-AC6, S317-AC7) · after: T2, S316-T3 · 3 h
- [ ] S317-T4 [manual] Faiz walks along the towers; one `evidence.md` line, no company names (S317-AC8) · after: T3, deploy · 1 h

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S317-AC1 | T1, T2, T3 | unit, headless 3D |
| S317-AC2 | T1, T2 | unit, headless 3D |
| S317-AC3 | T1 | unit |
| S317-AC4 | T1, T3 | unit, headless 3D |
| S317-AC5 | T1 | unit |
| S317-AC6 | T3 | e2e |
| S317-AC7 | T2, T3 | unit, e2e |
| S317-AC8 | T4 | manual |
