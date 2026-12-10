# S501 plan: Price zone and Mr Market's mood

| | |
|---|---|
| Spec | `specs/501-price-zone-and-mood/specification.md`, rev 2 |
| Spec issue | #97 |

## In plain words

The mood is one small, tested rule. It reads your worth guesses, his price and today's date. It gives one of six moods, or fog with a plain reason. Edges, age limits and the currency list live in one table file. You click to freeze both files.

S401's own task wires the mood into the world answer, once. Then a short S501 task proves the answer and the browser types.

One choice for you: the currency list. It is typed into the table, so no new library. It drops codes nobody quotes a price in, such as gold. Asleep counts as fog: a reason, never a source.

Undo: revert the task PRs. The frozen rule stays; a fix is a new `mood_v2`.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Table `backend/app/engine/tables/mood_v1.py`: `MOOD_RULES_VERSION = "mood_v1"`, the six values in order, band sides (below low Gloomy; below middle Glum; up to and including high Cheery; else Giddy), `RANGE_AGE_LIMIT_DAYS = 180`, `PRICE_AGE_LIMIT_DAYS = 5`, `ACCEPTED_CURRENCIES`, `MAX_ADJUSTED_EXPONENT = 30` | Add to `world_rules_v1.py`; keep `backend/app/world/price_age_stub.py`; the freeze file lists nothing, so neither is blocked | One home per rule (ET-2); size reads the same price limit | 3, 8 |
| 2 | `ACCEPTED_CURRENCIES`: a `frozenset` literal of the current ISO 4217 list one codes (withdrawn codes such as `BGN`, `HRK` removed) plus `COIN`, minus codes nobody quotes a price in: `XXX`, `XTS`, `XAU`, `XAG`, `XPT`, `XPD`, `XDR`, `XBA` to `XBD`, `XSU`, `XUA`, and fund codes `BOV`, `CLF`, `COU`, `MXV`, `UYI`, `CHE`, `CHW`, `USN`. The provenance line names the ISO 4217 amendment number and date; T1 checks post-2024 changes (`XCG` replaces `ANG`, `ZWG` replaces `ZWL`, `SLE`, `VED`). `CNH` is not ISO 4217, so Masked. Withdrawn or unknown: Masked, "currency unknown" (row 3 or 6) | `pycountry` or `babel` (new dependency); a `[A-Z]{3}` pattern (accepts "XYZ", fails AC20) | No dependency, exact, frozen with the rule. The spec says "ISO 4217"; the exclusions go further, so Faiz confirms (questions) | 2, 7 |
| 3 | Rule `backend/app/engine/world_rules/mood_v1.py`: `mood_for(inputs: MoodInputs, today: date) -> MoodResult`. Inputs: range (low, middle, high; currency; as-of, may be absent: row 5, "Worth guess date not stored"; `range_withheld: bool`), price (amount, currency, date). Each amount is parsed once (table below), then compared as exact `Decimal`s: no quantize, no float. The nine rows run in order; the first that applies returns | Parse in the build; `Fraction` | Bad input reaches the rule, so rows 2 and 7 are tested there | 1, 2 |
| 4 | `MoodResult(mood, reason, as_of)`. Four moods: no reason; as-of is the older input date. Masked, Asleep: reason, no as-of. The build adds sources; the rule never sees them | Rule builds the `Fact` | No schema imports in the rule | 8 |
| 5 | Asleep is fog: S401-T8 adds `"asleep"` to `FOG_WORDS` | Asleep as a known fact with the price's source | A stale or missing price is unknown (rule 2, ET-7) | 2 |
| 6 | Currency compare is exact and case kept: a `str` in the set. No trimming beyond the spec's empty rule (empty or all spaces is empty); `" NOK"`, `"nok"`, `"GBX"` and non-`str` are not accepted | Normalise case, trim, pence | Nothing made up is accepted | 2 |
| 7 | Which changes count (AC23): `counts_as_change(last, today) -> bool` in `world_rules/mood_change_v1.py`, frozen alone | Inside `mood_v1.py` | T1's freeze is never reopened | 3 |
| 8 | Labels and lines in `frontend/src/data/words/mood.ts`, typed `Record<MoodValue, {label, line}>` from generated types. Reasons stay in the rule and travel in the answer | Words on the server; S101's cart words | One words file, linted and snapshotted | 3, 6 |
| 9 | Wiring is S401-T8's alone. S501 builds rule, words and contract, and proves AC21 after S401-T8 | S501 wires; both do | One change to `build.py`; a task PR names one spec | 11 |

Proposed `specs/decisions.md` rows: 2 and 5.

### Parsing an amount (price, low, middle, high)

The pattern and `MAX_ADJUSTED_EXPONENT` are the spec's "plain decimal ... within the table's size limit"; no new meaning. Only `str` and `Decimal` are read; `None`, `int`, `float` and `bool` are not usable. A `str` must pass `re.fullmatch(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?", s, re.ASCII)` before `Decimal()`, because `Decimal()` itself accepts padding, `_` and non-ASCII digits. Then `is_finite()` comes before any comparison (comparing NaN raises), then `abs(adjusted()) <= 30`, then above zero. `InvalidOperation` is caught as not usable.

| Input | Result |
|---|---|
| `"NaN"`, `"sNaN"`, `"Infinity"`, `Decimal("Infinity")` | not usable (not finite) |
| `"1e3"` | 1000, usable |
| `"-0"`, `"0.0"`, `"-1"` | not above zero |
| `""`, `"abc"`, `"0x1"`, `"1,5"` | not usable (pattern; `InvalidOperation` if reached) |
| `" 1 "`, `"1\n"`, `"1_000"`, `"١"` | not usable (pattern) |
| `"1e999999"` | not usable (exponent cap) |
| `1.5`, `True`, `10` | not usable (type) |

## Data

None. The rule reads what S401 gathers; nothing is stored or sent. Stored practice ranges are out of scope.

## API contracts

`GET /api/world` keeps route, auth and errors. Shape change (T3): `Tower.mood` becomes `MoodFact`, `value` a `Literal` of the six; `RulesVersion.mood` a required `str`. `contract/openapi.json` and `frontend/src/api/types.gen.ts` are regenerated with S401-T6's tools.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `frontend/src/data/words/mood.ts` | new: six labels and lines | about 0.3 kB; 0 draw calls; phone tier unchanged |
| `types.gen.ts` | regenerated | 0 runtime bytes |
| `frontend/eslint.config.js` | retired "S501-AC8" in a comment becomes "S102" | none |

No screen, no 3D.

## Dependencies

- Reuse, idea only: Aladdin's `_zone` in `reuse-parts/backend/app/engine/valuation/board.py` (checked with `ls`). Rewrite: it says Glum at the middle and swaps disordered edges.
- Needs S401-T6 and S401-T7. Order: S501-T1, then S401-T8 (after S501-T1, and S501-T2 if its wiring needs the change rule), then S501-T3.
- S401-T8 imports `PRICE_AGE_LIMIT_DAYS`, deletes `mood_stub.py` and `price_age_stub.py` (and the docstring citing retired S501-AC4), adds `"asleep"`, sets `rules_version.mood` and joins sources.
- New libraries, services or settings: none.
- Freeze lines go in `.claude/frozen-versions.sha256`, which agents cannot edit: Faiz adds them in the task PR ("Faiz clicks"). T1's PR: `tables/mood_v1.py` and `world_rules/mood_v1.py`. T2's PR: `world_rules/mood_change_v1.py`.
- Task outline: T1 table, rule, parse table, two freeze lines (AC2, AC17 to AC20; 4 h; split rule from table if it runs long). T2 change rule, one freeze line, server words test (AC23, AC24 server half; 1.5 h). T3 contract, words file, lint comment (AC21, AC22, AC24; 3 h).

## Test plan

Pytest names start `test_s501_acN_`, Vitest names `S501-ACN:`. Pip's range is 8, 10, 12 `COIN`; today is 2026-12-01.

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S501-AC2 | unit | `test_s501_ac2_four_moods_at_edges` (`backend/tests/unit/test_mood_rule.py`) | 7.99 to 12.01 |
| S501-AC17 | unit | `test_s501_ac17_equal_edges` | the three ranges |
| S501-AC18 | unit | `test_s501_ac18_each_row_alone`, `..._every_possible_pair_lowest_wins` (a pair with row 6 has a usable price), `..._fog_never_a_mood`, `..._withheld_range_masked` | Pip, one row broken at a time |
| S501-AC19 | unit | `test_s501_ac19_price_age_edges`, `..._range_age_edges`, `..._undated_price_row_7`, `..._undated_range_row_5`, `..._dated_tomorrow`, `..._same_answer_whatever_the_clock` (AST scan: no `today()`, `now()` or `time` call) | 5, 6, none, minus 1; 180, 181, minus 1 |
| S501-AC20 | unit | `test_s501_ac20_bad_range_value_row_2`, `..._bad_price_row_7`, `..._infinity_and_snan_not_usable`, `..._1e3_is_1000`, `..._minus_zero_and_0_0_not_usable`, `..._padded_underscore_non_ascii_float_bool_refused`, `..._disordered_row_4`, `..._coin_and_nok_give_a_mood`, `..._eur_accepted_bgn_cnh_masked`, `..._unknown_withdrawn_or_metal_currency_row_3`, `..._usd_price_on_nok_range_row_6`, `..._zero_usd_price_row_7`, `..._no_price_empty_currency_row_7`, `..._no_rounding_9_9999999_glum`, `..._no_float` (AST scan) | null, "", "abc", "NaN", "0", "-1"; "XYZ", "BGN", "XAU" |
| S501-AC21 | API | `test_s501_ac21_every_mood_versioned_sourced_or_reasoned` (`backend/tests/integration/test_world_mood_api.py`) | `world_town.seed_town` |
| S501-AC22 | unit, Vitest, lint | `test_s501_ac22_contract_lists_six_moods_and_version`, `..._limits_and_currencies_only_in_table` (`backend/tests/unit/test_mood_contract.py`); "S501-AC22: client types hold the six moods and the version" (`frontend/src/api/moodContract.test.ts`); "S501-AC22: lint refuses comparing price.amount with range.high" (`frontend/src/lint/worldLint.test.ts`) | committed contract |
| S501-AC23 | unit | `test_s501_ac23_thirty_six_pairs_six_count` (`backend/tests/unit/test_mood_change.py`) | all 36 pairs |
| S501-AC24 | unit | `test_s501_ac24_values_and_reasons_no_banned_word` (`backend/tests/unit/test_mood_words.py`, via `scripts/check_words.py` and the ET-9 pattern); "S501-AC24: labels and lines pass ET-9" (`frontend/src/words.test.ts`) | every reason, N = 6 and 181 |

## Reviewers this plan needs

`constitution-auditor`; `economy-checker` (rule, table, parsing, change rule); `player-checker` (T3's words and lint comment).

## Rollback

Revert T3, S401-T8 (stubs return), T2, T1. Nothing is stored.

## Questions for you

- Currencies: drop metals, `XDR`, bond units, fund codes, withdrawn codes and `CNH` (not ISO 4217) (decision 2)? Recommended yes.

## Risks and open questions

- `.claude/frozen-versions.sha256` lists no file on `main`, though S401-T1 planned three lines. Rule 3 protects nothing yet; the main session should raise it.
- Mood sources: S401's gatherer writes one source for all facts ("stored facts"), so AC21's "own source fields" shows a shared label. S401 to confirm.
- S401-T8's Asleep tests go in a new `test_world_asleep.py`: `test_world_build.py` has 389 lines.
- Not done here: the worth range and its guard (`range_withheld` stays false), a rules JSON contract (S102), the cart (S101).
