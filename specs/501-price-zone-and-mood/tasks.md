# S501 tasks: Price zone and Mr Market's mood

Spec: `specs/501-price-zone-and-mood/specification.md`, rev 2. Plan: `specs/501-price-zone-and-mood/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test, named
`test_s501_acN_...` (pytest) or `S501-ACN: ...` (Vitest). A box is ticked in the task's own PR, and the line lists
only criteria whose tests land in that PR. "Faiz clicks" marks a freeze line in `.claude/frozen-versions.sha256`,
which agents cannot edit: Faiz adds it in the task PR. No task edits `ci.yml`.

- [x] S501-T1 Mood table and mood rule, frozen as `mood_v1` (S501-AC2, S501-AC17, S501-AC18, S501-AC19, S501-AC20) · after: none (S401-T6, S401-T7 merged) · 4 h · engine-builder · Faiz clicks · #131
  - `backend/app/engine/tables/mood_v1.py` (plan decisions 1 and 2: version, six values, band sides, the two age limits, `ACCEPTED_CURRENCIES` with its ISO 4217 provenance line and the post-2024 codes checked, `MAX_ADJUSTED_EXPONENT`).
  - `backend/app/engine/world_rules/mood_v1.py`: `mood_for(inputs, today) -> MoodResult`, the nine rows in order, the plan's parse table (decisions 3, 4, 6). No clock, no float, no schema import.
  - Tests first in `backend/tests/unit/test_mood_rule.py`: every AC2 and AC17 to AC20 name in the plan's test plan, Pip's range 8, 10, 12 `COIN`, today 2026-12-01, the AST scans for clock calls and floats.
  - Freeze lines: `tables/mood_v1.py` and `world_rules/mood_v1.py`.
  - If it runs past 4 h, split: T1a the table and its tests (part of AC20's currency cases), T1b the rule. Both land before S401-T8.
- [x] S501-T2 Which mood changes count, frozen alone; server words check (S501-AC23, S501-AC24 server half) · after: S501-T1 · 1.5 h · engine-builder · Faiz clicks · #132
  - `backend/app/engine/world_rules/mood_change_v1.py`: `counts_as_change(last, today) -> bool` (plan decision 7).
  - Tests: `test_s501_ac23_thirty_six_pairs_six_count` in `backend/tests/unit/test_mood_change.py`; `test_s501_ac24_values_and_reasons_no_banned_word` in `backend/tests/unit/test_mood_words.py` (every reason the rule can give, N = 6 and 181, via `scripts/check_words.py` and the ET-9 pattern).
  - Freeze line: `world_rules/mood_change_v1.py`.
- [x] S501-T3 Mood in the contract, the browser types and the words file (S501-AC21, S501-AC22, S501-AC24 browser half) · after: S501-T2, S401-T8 · 3 h · engine-builder · #133
  - `Tower.mood` becomes `MoodFact` (`value` a `Literal` of the six), `RulesVersion.mood` a required `str`; `contract/openapi.json` and `frontend/src/api/types.gen.ts` regenerated with S401-T6's tools.
  - `frontend/src/data/words/mood.ts`: six labels and lines, typed `Record<MoodValue, {label, line}>` (plan decision 8).
  - `frontend/eslint.config.js`: the comment citing retired "S501-AC8" now cites S102. Comment only.
  - Tests: `test_s501_ac21_every_mood_versioned_sourced_or_reasoned` (`backend/tests/integration/test_world_mood_api.py`, `world_town.seed_town`); `test_s501_ac22_contract_lists_six_moods_and_version` and `..._limits_and_currencies_only_in_table` (`backend/tests/unit/test_mood_contract.py`); "S501-AC22: client types hold the six moods and the version" (`frontend/src/api/moodContract.test.ts`); "S501-AC22: lint refuses comparing price.amount with range.high" (`frontend/src/lint/worldLint.test.ts`); "S501-AC24: labels and lines pass ET-9" (`frontend/src/words.test.ts`) and the words snapshot.
  - Touches `frontend/`, so `player-checker` reviews it with `economy-checker`.

Outside S501:

- S401-T8 wires the rule into the world answer, once (plan decision 9). It waits on S501-T1 only: the change rule
  (S501-T2) feeds S101's "What changed?" card, not the world answer. It imports `PRICE_AGE_LIMIT_DAYS`, deletes `mood_stub.py` and `price_age_stub.py`,
  adds `"asleep"` to `FOG_WORDS`, sets `rules_version.mood` and joins sources. Its Asleep tests go in `test_world_asleep.py`.
- S402-T5 follows S401-T8.

## AC coverage

| AC | Tasks | Test level | File | Notes |
|---|---|---|---|---|
| S501-AC2 | T1 | unit | `backend/tests/unit/test_mood_rule.py` | 7.99 to 12.01 |
| S501-AC17 | T1 | unit | `backend/tests/unit/test_mood_rule.py` | the three equal-edge ranges |
| S501-AC18 | T1 | unit | `backend/tests/unit/test_mood_rule.py` | each row alone, every pair, lowest row wins |
| S501-AC19 | T1 | unit | `backend/tests/unit/test_mood_rule.py` | age edges; AST scan for clock calls |
| S501-AC20 | T1 | unit | `backend/tests/unit/test_mood_rule.py` | parse table, currencies, no rounding; AST scan for floats |
| S501-AC21 | T3 | API | `backend/tests/integration/test_world_mood_api.py` | needs S401-T8 merged |
| S501-AC22 | T3 | unit, Vitest, lint | `backend/tests/unit/test_mood_contract.py`, `frontend/src/api/moodContract.test.ts`, `frontend/src/lint/worldLint.test.ts` | committed contract |
| S501-AC23 | T2 | unit | `backend/tests/unit/test_mood_change.py` | all 36 pairs, 6 count |
| S501-AC24 | T2, T3 | unit, Vitest | `backend/tests/unit/test_mood_words.py`, `frontend/src/words.test.ts` | server reasons in T2, browser labels and lines in T3 |

AC1 and AC3 to AC16 are retired in rev 2 (see the spec's Revisions); no task covers them and no test may name them.

## Found while building

- #N: ...
