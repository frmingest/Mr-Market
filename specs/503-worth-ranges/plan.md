# S503 plan: Worth ranges from filed yearly figures

| | |
|---|---|
| Spec | `specs/503-worth-ranges/specification.md`, rev 1 |
| Spec issue | #350 |

## In plain words

After the weekend job has read the yearly reports, a second step works out what each company looks worth: low, middle and high. Mr Market's price is then compared with that range at the cart. Too little data gives no range and a plain reason.

Two choices for you. Future money is discounted at 10% a year for every company. A range more than three times away from the price, either way, is held back as not believable.

Biggest risk: a worth guess from past figures can be wrong for a company that is changing fast. That is why it is a range, dated, and never a target. Undo: remove the step from the job; ranges age to Masked after 180 days.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Every number lives in `engine/tables/worth_v1.py`, the steps in `engine/world_rules/worth_v1.py`, frozen together: hurdle 10%, long-run growth 2.5%, growth cap 10%, 10 years, plus and minus 3 points, window 5 years, at least 3, uneven above 2x or below half the median, bank return cap 20%, plus and minus 2 points, belief limit 3x | Aladdin's `valuation_assumptions_v1.py` | It imports a file missing here, and its discount rate moves with the market (D-020 says fixed) | 1, 3 |
| 2 | Reuse `engine/valuation/dcf.py`, `growth.py`, `financials.py` unchanged; rewrite the owner earnings and certificate steps from `reuse-parts/backend/app/engine/metrics.py` with provenance | Write the discounting again | Tested, and the spec's examples were computed with it | 1, 9 |
| 3 | Work in an explicit 50-digit `Decimal` context; round once, at the end, to three significant digits, half-even | Ambient context; round per step | Same input, same answer on any machine | 1 |
| 4 | The rule takes statement lines, splits and nothing else; no price parameter, and a test checks its signature | Trust | AC5 | 1 |
| 5 | Each year's lines come from the newest report covering it, by S407's `newest_report.py` | A second pick rule | One home | 2 |
| 6 | A missing line makes that year unusable. Exception: lease and decommissioning payments count as none when the report has a tagged cash flow statement and no line for them (S407 stores a 0 with `how` = none printed) | Always unusable; prove by adding up the section | Yearly reports must tag each cash flow line, so no tag means no such line. A company's own line would break the sum for most reports | 2 |
| 7 | Shares: filed count at year end, else profit over basic earnings per share when half its last printed digit moves the count by 1% or less. Later splits (`ex_date` after year end, on or before the run day) multiply it | Yahoo's share count | Undated, and not a filed figure | 2 |
| 8 | One row a company a run day, in `worth_ranges`: a range, or a reason with empty amounts. The newest row wins | Delete the old range | AC8, and history stays for S505 | 2, 3 |
| 9 | S407's job hands over the companies whose newest report it read or already knew. Others get no new row. A held company S407 cannot look up gets a reason row | Date by report year end | A year-end date would mask every range for half the year (question 2) | 2, 10 |
| 10 | Splits are read once per company per run by `get_split_history`; a failure means no new row for that company | Skip the split | A missed split is wrong by its whole factor | 2 |
| 11 | The belief limit is judged at read time, in `build`, with the newest stored price of any age, by multiplying (`middle > 3 * price`, `3 * middle < price`). It sets `withheld`, which `mood_v1` already knows. The stored row never changes | At the weekend step | Price must not touch the stored range (AC5) | 1, 2 |
| 12 | Different currencies: `build` multiplies each side into NOK with S405's `pick_rate` (5 days), no division, then calls `mood_v1` in NOK. The mood's date is the oldest of range, price and rate. The amounts shown keep their own currency. No usable rate: passed as they are, and `mood_v1` gives its currency reason. The belief limit uses the same NOK amounts; with no rate it is not judged, and the mood is Masked anyway | Divide to one currency | Exact; `mood_v1` unchanged | 1, 2, 3 |
| 13 | The weekday price job also asks for a NOK rate for each currency in a held company's newest `worth_ranges` row | A second rate job | One home for rates; that thread asked us to add it here | 8 |

T4 writes the rule's name, `worth_v1`, into the world answer's source line, not into `rules_version`, whose shape is frozen with frames.

## Data

Migration: the next free number after S407's, up/down/up in CI. Derived from public figures.

| Table / field | Change |
|---|---|
| `worth_ranges.low`, `middle`, `high`, `currency` | become nullable; all four set, or all four empty with a reason (check constraint) |
| `worth_ranges.reason` | new, `String(200)`, nullable |
| `worth_ranges.year_end` | new date, nullable: newest report year used |
| `worth_ranges.split_factor` | new `Numeric(28,10)`, nullable, so the row can be recomputed |

The downgrade deletes rows that hold only a reason, then restores NOT NULL. Retention: "UNKNOWN - owner: Faiz".

## API contracts

`GET /api/world`: shape unchanged. `worth_range` carries amounts or the stored reason; the mood follows `mood_v1`. No new query: rates are already read (S405-T4).

## Logic and files

Pure: `engine/tables/worth_v1.py`, `engine/world_rules/worth_v1.py` (entry `worth_for(years, splits, run_day) -> WorthResult`), `engine/world_rules/owner_earnings.py`, `engine/world_rules/share_count.py`, `world/compare_worth.py` (decisions 11 and 12).

With I/O: `facts/filings/worth_store.py`, `jobs/worth_step.py`, called by `jobs/reports_weekly.py` after its last company. The step has its own commit: if it fails, the report lines stay and the job exits 1.

Changed: `models/world_facts.py`, `world/gather.py`, `world/build.py`, `world/sample_town.py` (optional reason, default None; the frozen sample file is untouched), `jobs/prices_daily.py`.

Reasons are fixed sentences with counts or dates only, kept in one place and checked against the banned words. Logs: counts and error types.

## Frontend and 3D

None. The cart and the tower card already show a range or a reason.

## Dependencies

- Must merge first: S407-T4 for T3; S407-T6 for T3; S405-T4 and S407-T7 for T4 (same files); S405-T3 for T5. T1 needs nothing outside this spec; T2 needs S407-T2.
- New libraries, services or settings: none. The Yahoo row in the third-party register and `data-map.md` gain "splits", in T3.

## Test plan

Made-up figures (PIP, DEMO-1); outside calls fail. T1's expected values come from a second route written in the test: plain year-by-year `Fraction` sums, not the engine.

| AC | Level | Test name |
|---|---|---|
| S503-AC1 | unit | `test_s503_ac1_steady` |
| S503-AC2 | unit | `test_s503_ac2_uneven_capped_falling` |
| S503-AC3 | unit | `test_s503_ac3_bank_and_certificates` |
| S503-AC4 | unit, API | `test_s503_ac4_no_range_reasons` (one case each); `test_s503_ac4_masked` |
| S503-AC5 | unit, integration | `test_s503_ac5_rule_takes_no_price`; `test_s503_ac5_two_prices_same_rows` |
| S503-AC6 | unit, API | `test_s503_ac6_three_times_edges`; `test_s503_ac6_held_back_masked` |
| S503-AC7 | integration | `test_s503_ac7_one_row_a_run_day` |
| S503-AC8 | integration, API | `test_s503_ac8_reason_row_wins` |
| S503-AC9 | integration | `test_s503_ac9_failure_keeps_old_date` |
| S503-AC10 | API | `test_s503_ac10_usd_worth_nok_price`; `test_s503_ac10_old_rate_masked` |
| S503-AC11 | integration | `test_s503_ac11_report_currency_rate` |
| S503-AC12 | unit, integration | `test_s503_ac12_split_after_and_before` |
| S503-AC13 | unit | `test_s503_ac13_words`; `test_s503_ac13_logs_name_nothing` |
| S503-AC14 | manual | Faiz; `evidence.md` line |

## Reviewers this plan needs

`constitution-auditor`, `economy-checker`, `spec-checker`. No frontend path, so no `player-checker`.

## Rollback

Remove the step from the job; revert task PRs newest first; downgrade one migration. Existing ranges age to Masked.

## Risks and open questions

- A split between two weekend runs leaves the range per old share for up to a week. The belief limit catches only the large ones.
- Reports give no more than two years each, so five years need four reports. A newly listed company has no range for years.
- A lease or decommissioning payment hidden inside another printed line makes earnings look a little higher.
- One hurdle for all currencies is a choice, not a fact (question 1).
