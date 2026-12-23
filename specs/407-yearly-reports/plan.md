# S407 plan: Yearly reports give each tower its walls

| | |
|---|---|
| Spec | `specs/407-yearly-reports/specification.md`, rev 1 |
| Spec issue | #349 |

## In plain words

A job runs on Saturday morning and again on Sunday. It asks Newsweb, the Oslo exchange's announcement site, for your companies' yearly reports. It stores the numbers each company tagged, with a link, and throws the file away. Your towers then show real walls.

Two choices for you. The job is a third small Railway service. Newsweb's address is undocumented and could change.

Biggest risk: companies tag their figures in different ways. A figure the reader cannot place stays unknown, so some walls will read "unsurveyed" at first. Undo: switch the service off; stored walls stay until their report is 18 months old.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Job `reports-weekly` in `app.jobs.JOBS`, third Railway cron service `mr-market-reports` (`railway.reports.json`, `0 6 * * 6,0` UTC), through S403-T5's entrypoint. `job_runs` day is the UTC date, slot `weekend`; a second start that day stops | Architecture section 9's daily `filings_daily` | Reports are yearly; Sunday repeats the run, cheap as known reports are skipped | 7, 8 |
| 2 | Two layers. `filings` and append-only `filing_lines` keep what each report said. `financial_facts` holds the wall lines the game reads, derived by a pure rule | Write wall lines only | S503 needs the statement lines, and a restatement must not erase the older one (AC8) | 1, 2 |
| 3 | For each year, all lines come from the newest report that covers it (publication time, then message id), never mixed. Every wall kind is written for each year, NULL when unknown | Newest non-empty line | `gather` takes the newest row of each kind: without the NULL it would borrow 2024's EBITDA (AC5) | 2 |
| 4 | Port Aladdin's `ixbrl.py` (1,626 lines) as four files under 400 lines, with provenance. Drop SEC tags and page text | Keep one file; an XBRL library | Tested | 3, 5, 9 |
| 5 | The IFRS tag list is typed into `engine/tables/ifrs_lines_v1.py`, frozen. Aladdin's own list is not in `reuse-parts/`, so each tag is checked against the IFRS taxonomy. A company's own tag gives a figure only for lease and decommissioning payments and one line of borrowings with leases; any other that may matter makes its line unknown | All own tags by name; none | A name is no definition; a missed payment flatters worth | 2, 3 |
| 6 | Accepted: whole-group contexts (no segment or other dimension), a full year of 350 to 380 days or its closing date, one ISO currency, plain numbers. Two different values for one line and year give unknown; equal at the coarser printed precision is one value | First or largest value | AC6 | 2 |
| 7 | Borrowings: the borrowing lines on a balance sheet whose liabilities add up to every printed subtotal, within the rounding their `decimals` state, and whose every line can be placed; none a borrowing means zero. A combined borrowings and lease line counts as printed | Missing means zero | AC7: a basalt wall must be proven | 1, 2 |
| 8 | Interest cover is stored to 10 decimals, rounded down (`ROUND_FLOOR`); `no_interest_paid` is 1 only for a tagged zero expense | Half-even | Rounding can never lift a wall onto the 3x edge | 1 |
| 9 | Bank or insurer: a fact kind `bank_or_insurer` (1 or 0, NULL when unclear) from balance-sheet tags. `build._wall_inputs` passes a company with a read report and unknown type as `stock`, and the class as a sector word; stored values win; a fund stays a fund. `wall_v1` is unchanged | Fill `companies.sector` | A broker's field and a derived class stay apart | 2, 3 |
| 10 | Age limit: 18 calendar months after year end (same day, else the month's last), in `engine/tables/filings_v1.py` with the four-report limit and size caps. Judged at read time in `build` | In the job | The wall ages even if the job stops | 1, 3 |
| 11 | Files: streamed download, stopped at 150 MB; unpacked member stopped at 150 MB while unpacking; hashed, slimmed (`ixbrl_slim`), parsed in memory with entities, DTD and network off | The provider's 300 MB read | A 100 MB file slimmed to 12 KB in 0.15 s at about 307 MB of memory (prototype, made-up file); T8 records the real peak | 5, 9 |
| 12 | The announcement's issuer sign must equal the one asked for. A refused file is stored in `filings` with its outcome and reader version, no lines; retried only when `ifrs_lines_v1` becomes v2. A network failure stores nothing | Retry weekly | AC10, AC12 | 5, 8 |
| 13 | One company fails: go on, exit 0. All fail: exit 1. Two seconds between requests | Parallel | A light hand on an undocumented site | 8 |

T8 adds a `specs/decisions.md` row for decision 1 and the source (Newsweb, undocumented, owner-only) and corrects architecture section 9.

## Data

Migration: the next free number (`0006_filings.py` today), up/down/up in CI. Public figures.

| Table / field | Change |
|---|---|
| `filings` | new: id, `company_id`, `message_id`, `url`, `published_at`, `sha256`, `year_end`, `currency`, `outcome`, `reader_version`, `fetched_at`; unique (`company_id`, `message_id`, `reader_version`). Year end, currency and hash NULL when refused |
| `filing_lines` | new, append-only: id, `filing_id`, `year_end`, `line`, `value` `Numeric(28,10)`, `currency` (NULL for shares), `decimals`, `how` (tag, sum, stand-in, none printed); unique (`filing_id`, `year_end`, `line`) |
| `financial_facts` | no column change; new kind `bank_or_insurer`; `source` is `newsweb:<message id>`, which finds the link. Rows for a year are replaced when a newer report covers it |

Lines stored: operating profit, D&A and impairment, living-stock gains, interest expense, interest paid, profit to ordinary holders, discontinued profit, total equity (the bank wall's), equity to ordinary holders, total assets, cash, borrowings, capital spending, lease payments, decommissioning payments, shares (or certificates) and basic earnings per share. S503 reads them.

"Statement tables" watchers (`tests/statement_watch.py`) gain both tables. Retention: "UNKNOWN - owner: Faiz".

## API contracts

`GET /api/world`: shape unchanged. New wall reasons "no yearly report read yet" and "last yearly report is for <date>, too old". No new query.

## Logic and files

Pure, in `backend/app/facts/filings/`:

- `extraction/ix_file.py`, `ix_contexts.py`, `ix_numbers.py`, `ix_document.py`, `extraction/ifrs_statement.py`: the split port.
- `newest_report.py`: decision 3, the newest four, already-read reports skipped.

Pure and frozen, in `engine/world_rules/`: `tagged_lines_v1.py`, `borrowings_v1.py` (decision 7), `statement_lines_v1.py`, `wall_lines_v1.py`.

With I/O: `facts/filings/store.py`, `jobs/reports_weekly.py`. Changed: `providers/newsweb_filing_provider.py` (stream, cap, issuer check), `world/gather.py`, `world/build.py`, `world/sample_town.py` (`StatementIn.bank_or_insurer`, optional, default None; the frozen sample file is untouched).

Job order: sample mode (one log line, exit 0); slot; held companies with an `.OL` symbol, funds left out; for each: list, choose, download, read, store in one transaction, derive; `job_runs`; exit code. It returns each company's outcome for S503. Logs: counts and error types.

Reuse: `reuse-parts/backend/app/facts/filings/newsweb_annual_report.py`, `newsweb_report_fetch.py`, `eligibility.py`, `extraction/ixbrl.py`, each with a provenance line.

## Frontend and 3D

None: walls and reasons are already drawn (S302, S107).

## Dependencies

- Must merge first: S404-T5 (real holdings), S406-T4 (price symbols), S405-T3 (`job_runs` in use) for T6; S405-T4 for T7 (same files); S403-T5 (#214) for T8. T1 to T5 wait for nothing outside this spec.
- New libraries: none (`lxml` is already pinned).
- Outside service: Newsweb moves from "dropped" to active in `third-party-register.md`; `data-map.md` gains rows for `filings` and `filing_lines`; tables in T4, the source in T6.
- New service: `mr-market-reports`, same image and `DATABASE_URL`. Settings: none new.

## Test plan

Made-up files (PIP, DEMO-1 to DEMO-4); a fake Newsweb; outside calls fail.

| AC | Level | Test name |
|---|---|---|
| S407-AC1 | integration | `test_s407_ac1_report_becomes_lines_once`; `test_s407_ac1_no_file_left` |
| S407-AC2 | API | `test_s407_ac2_brick_wall_from_report` |
| S407-AC3 | unit, API | `test_s407_ac3_class_from_balance_sheet`; `test_s407_ac3_stored_sector_wins` |
| S407-AC4 | API | `test_s407_ac4_report_shows_company`; `test_s407_ac4_fund_and_no_report` |
| S407-AC5 | integration, API | `test_s407_ac5_older_year_never_borrowed` |
| S407-AC6 | unit | `test_s407_ac6_unclear_values_refused` (one case each) |
| S407-AC7 | unit | `test_s407_ac7_zero_only_when_sums_close` |
| S407-AC8 | integration | `test_s407_ac8_newest_report_wins` |
| S407-AC9 | integration | `test_s407_ac9_newest_four_then_no_download` |
| S407-AC10 | integration | `test_s407_ac10_one_failure`; `test_s407_ac10_all_fail` |
| S407-AC11 | integration | `test_s407_ac11_who_is_asked` |
| S407-AC12 | unit, integration | `test_s407_ac12_hostile_file` (one case each); `test_s407_ac12_refused_not_fetched_again` |
| S407-AC13 | unit | `test_s407_ac13_eighteen_months_and_a_day` |
| S407-AC14 | unit, integration | `test_s407_ac14_logs_name_nothing`; `test_s407_ac14_sample_and_read_call_nothing` |
| S407-AC15 | unit | `test_s407_ac15_newsweb_registered` |
| S407-AC16 | manual | Faiz; `evidence.md` line |

## Reviewers this plan needs

`constitution-auditor`, `economy-checker`, `spec-checker`.

## Rollback

Switch off `mr-market-reports`; revert task PRs newest first; downgrade one migration. Deleting `financial_facts` rows sourced `newsweb:` returns walls to "unsurveyed".

## Risks and open questions

- Newsweb was not reachable here: AC16 is the first live look.
- IFRS 18 is mandatory from 1 January 2027, earlier by choice: its new profit tags read as unknown until `ifrs_lines_v2`.
