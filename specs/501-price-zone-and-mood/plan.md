# S501 plan: Price zone and Mr Market's mood

| | |
|---|---|
| Spec | `specs/501-price-zone-and-mood/specification.md`, rev 2 |
| Spec issue | #97 |

## In plain words

We write Mr Market's mood as one small, tested rule. It reads your worth guesses, his price and today's date. It gives one of six moods, or fog with a plain reason. Edges, age limits and the currency list live in one table file. You click to freeze both files.

The world answer gets the mood through S401's own task, so the wiring is built once. After that, a short S501 task proves the answer and the browser types.

Two choices for you. The currency list is typed into the table, so we need no new library. Asleep counts as fog: it needs a reason and never shows a source.

Biggest risk: a price with no date has no reason in the spec yet.

Undo: revert the task PRs. The frozen rule stays; a fix is a new `mood_v2`.

## Decisions

| # | Decision | Options weighed | Why this one | Constitution rule it touches |
|---|---|---|---|---|
| 1 | Table `backend/app/engine/tables/mood_v1.py`: `MOOD_RULES_VERSION = "mood_v1"`, the six values in order, the band sides (below low Gloomy; below middle Glum; up to and including high Cheery; else Giddy), `RANGE_AGE_LIMIT_DAYS = 180`, `PRICE_AGE_LIMIT_DAYS = 5`, `ACCEPTED_CURRENCIES` | Add to `world_rules_v1.py` (frozen with wall and size); keep `price_age_stub.py` | One home per rule (ET-2); size reads the same price limit | 3, 8 |
| 2 | `ACCEPTED_CURRENCIES` is a `frozenset` literal: ISO 4217 list one's active alphabetic codes plus `COIN`, without `XXX` ("no currency") and `XTS` ("testing"). The provenance line names the list and its publication date, copied when T1 is built | `pycountry` or `babel` (new dependency); a `[A-Z]{3}` pattern (accepts "XYZ", fails AC20) | No dependency, exact, frozen with the rule | 2, 7 |
| 3 | Rule `backend/app/engine/world_rules/mood_v1.py`: `mood_for(inputs: MoodInputs, today: date) -> MoodResult`. Inputs: range (`Decimal`, `str` or `None` per edge; currency; as-of; `range_withheld: bool`), price (amount, currency, date). The rule parses each amount once; non-finite is "not a number". It compares exact `Decimal`s: no quantize, no float. The nine rows run in order; the first that applies returns | Parse in the build; a `Fraction` route | Bad input reaches the rule, so rows 2 and 7 are tested there | 1, 2 |
| 4 | `MoodResult(mood, reason, as_of)`. The four moods: no reason; as-of is the older input date. Masked and Asleep: reason, no as-of. The build adds the source (price and range sources joined); the rule never sees sources | Rule builds the whole `Fact` | Keeps the rule free of schema imports | 8 |
| 5 | Asleep is fog: S401-T8 adds `"asleep"` to `FOG_WORDS`, so it needs a reason and carries no source | Asleep as a known fact with the price's source | A stale or missing price is unknown (rule 2, ET-7) | 2 |
| 6 | Currencies match exactly, case kept: "nok" and "GBX" are not accepted | Normalise case or pence | Nothing made up is accepted | 2 |
| 7 | Which changes count (AC23): `counts_as_change(last, today) -> bool` in `world_rules/mood_change_v1.py`, frozen alone | Inside `mood_v1.py` | T1's freeze is never reopened | 3 |
| 8 | Labels and spoken lines in `frontend/src/data/words/mood.ts`, typed `Record<MoodValue, {label, line}>` from the generated types. Reasons stay in the rule file and travel in the answer | Words on the server; in S101's cart words | One words file; the words lint and snapshot cover it; S101 reads it | 3, 6 |
| 9 | Wiring is S401-T8's alone. S501 tasks build the rule, words and contract, and prove AC21 after S401-T8 merges | S501 wires; both do | One change to `build.py`; a task PR names one spec, so S501-AC21's test lands in an S501 task | 11 |

Proposed `specs/decisions.md` rows: 2 and 5.

## Data

None. The rule reads what S401 already gathers. Nothing is stored or sent.

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| none | | | |

## API contracts

`GET /api/world` keeps its route, auth and errors. Shape change (T3): `Tower.mood` becomes `MoodFact`, whose `value` is a `Literal` of the six values; `RulesVersion.mood` becomes a required `str`. `contract/openapi.json` and `frontend/src/api/types.gen.ts` are regenerated with S401-T6's tools.

| Method and path | Request | Response | Errors | Auth |
|---|---|---|---|---|
| `GET /api/world` | unchanged | `WorldStateV1`, mood as above | unchanged | S901 session |

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `frontend/src/data/words/mood.ts` | new: six labels and lines | about 0.3 kB; 0 draw calls; phone tier unchanged |
| `types.gen.ts` | regenerated | types only, 0 runtime bytes |
| `frontend/eslint.config.js` | the comment's retired "S501-AC8" becomes "S102" | none |

No screen and no 3D: the cart is S101's.

## Dependencies

- Reuse, an idea only: Aladdin's `_zone` in `reuse-parts/backend/app/engine/valuation/board.py` (checked with `ls`). Rewrite: at the middle it says Glum where S501 says Cheery, and it swaps disordered edges where S501 masks.
- Must merge first: S401-T6 and S401-T7 (both merged). T3 waits for S401-T8.
- S401-T8 consumes the interface above and also does these jobs. It imports `PRICE_AGE_LIMIT_DAYS` from the table. It deletes `mood_stub.py` and `price_age_stub.py`, which removes the docstring that cites retired S501-AC4. It adds `"asleep"`, sets `rules_version.mood`, and joins the sources.
- New libraries, services or settings: none.
- Task outline for `/tasks`: T1 table, rule and two freeze lines (AC2, AC17 to AC20; 4 h). T2 change rule, one freeze line, server words test (AC23, AC24 server half; 1.5 h). T3 contract, words file, lint comment (AC21, AC22, AC24; 3 h; after S401-T8).

## Test plan

Pytest names start `test_s501_acN_`, Vitest names `S501-ACN:`. Pip's practice range is 8, 10, 12 `COIN`; today is fixed at 2026-12-01.

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S501-AC2 | unit | `test_s501_ac2_four_moods_at_edges` (`backend/tests/unit/test_mood_rule.py`) | 7.99 to 12.01 |
| S501-AC17 | unit | `test_s501_ac17_equal_edges` | the three ranges |
| S501-AC18 | unit | `test_s501_ac18_each_row_alone`, `..._every_possible_pair_lowest_wins` (pairs built from one case per row; a pair with row 6 also has a price amount), `..._fog_never_a_mood`, `..._withheld_range_masked` | Pip, one row broken at a time |
| S501-AC19 | unit | `test_s501_ac19_price_age_edges`, `..._range_age_edges`, `..._dated_tomorrow`, `..._same_answer_whatever_the_clock` (no new library: an AST scan finds no `today()`, `now()` or `time` call, and repeated calls agree) | 5, 6, minus 1; 180, 181, minus 1 |
| S501-AC20 | unit | `test_s501_ac20_bad_range_value_row_2` (each value x each edge), `..._bad_price_row_7`, `..._disordered_row_4`, `..._coin_and_nok_give_a_mood`, `..._unknown_or_no_range_currency_row_3`, `..._usd_price_on_nok_range_row_6`, `..._no_price_empty_currency_row_7`, `..._no_rounding_9_9999999_glum`, `..._no_float` (AST scan of both files) | null, "", "abc", "NaN", 0, -1 |
| S501-AC21 | API | `test_s501_ac21_every_mood_versioned_sourced_or_reasoned` (`backend/tests/integration/test_world_mood_api.py`; `test_world_api.py` is at 380 lines) | `world_town.seed_town` |
| S501-AC22 | unit, Vitest, lint | `test_s501_ac22_contract_lists_six_moods_and_version`, `..._limits_and_currencies_only_in_table` (AST scan of `backend/app`; the stubs are gone) (`backend/tests/unit/test_mood_contract.py`); "S501-AC22: client types hold the six moods and the version" (`frontend/src/api/moodContract.test.ts`, which compares the contract enum with the words keys); "S501-AC22: lint refuses comparing price.amount with range.high" (`frontend/src/lint/worldLint.test.ts`) | committed contract |
| S501-AC23 | unit | `test_s501_ac23_thirty_six_pairs_six_count` (`backend/tests/unit/test_mood_change.py`) | all 36 pairs |
| S501-AC24 | unit | `test_s501_ac24_values_and_reasons_no_banned_word` (`backend/tests/unit/test_mood_words.py`, via `scripts/check_words.py`'s `load_rules` and `lint_string`, plus the ET-9 pattern); "S501-AC24: labels and lines pass ET-9" (`frontend/src/words.test.ts`, now with `mood.ts` and its snapshot lines) | every reason, N = 6 and 181 |

Checked here: every value, label, line and reason passes both lists.

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (rule, table, edges, change rule); `player-checker` (T3's words file and lint comment). No compliance register change.

## Rollback

Revert T3, then S401-T8 (the stubs return), then T2 and T1. Nothing is stored. The freeze lines stay; a changed rule is `mood_v2.py`.

## Risks and open questions

- **A price with no date** is allowed by S402's input model (`PositionIn.price_date`), not by stored rows. The spec gives no row or reason for it. This needs a spec revision before T1. Proposal: row 7, "Price date not stored".
- `XXX` and `XTS` are left out of "ISO 4217" (decision 2). `economy-checker` or Faiz should confirm this reading.
- `.claude/frozen-versions.sha256` lists no file on `main`, though S401-T1 planned three lines. Rule 3 protects nothing yet; the main session should raise it.
- `worth_ranges.currency` is `String(3)`, so `COIN` cannot be stored in Postgres. Sample mode reads the file, so this is safe; a stored practice range is not.
- Mood sources: S401's gatherer writes one source for all facts ("stored facts"), not each row's own `source`. AC21's "own source fields" then shows a shared label. S401 should confirm or revise.
- S401-T8's Asleep tests push `test_world_build.py` (389 lines) over 400; it should start a new file.
- Not done here: the worth range and its guard (`range_withheld` stays false until that spec), a rules JSON contract for the practice yard (S102), and the cart (S101).
