# S408 plan: The Genie

| | |
|---|---|
| Spec | `specs/408-the-genie/specification.md`, rev 1 |
| Spec issue | #567 |

## In plain words

Your server asks Claude about one company at a time, with figures it already holds. Each line of the answer is checked. Nothing can be sent until you make an Anthropic account, buy credit and
paste its key into Railway.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Claude Opus 5.6 (`claude-opus-5-6`), effort `medium`, called at Anthropic; place `global`, tier standard | Gemini, Mistral; Sonnet 5.6 at half the price | Its terms could be read; the others' pages would not open here. The writer is Claude too: Faiz decides | 7 |
| 2 | No company name or sector is sent | Send the name | No outside text | 5, 9 |
| 3 | One blind pass | Aladdin's second | Whys stay home | 4 |
| 4 | `brain/facts_v1.py` is pure: numbered facts in fixed order, and a SHA-256 over sent text, prompt and lines versions; "current" compares it. The returns record goes as fixed text ("4 of 5 years returned 10% or better"; unknown gives its plain reason, as `marks.ts` words it) | Send codes | `no_money` would be misread | 1, 2, 8 |
| 5 | Direction is for the newest year only, both years from the report that speaks for it (`filing_lines` holds its comparative), next to each other by `fiscal_years`, same currency. "Same" is judged at the shown rounding. No pair, a year claimed twice, and share counts always (no split date is stored; the question says a split can change them): "not known" | Two reports | Restatements look like changes | 1, 2 |
| 6 | Structured output, a Pydantic shape: four lists of `{text, facts}`, extra fields refused, six lines a part kept | Free text | Checkable | 5 |
| 7 | `engine/tables/genie_lines_v1.py` holds limits, amount and advice words; `brain/lines_v1.py` checks. `brain/banned.py` owns the one parser of `docs/compliance/banned-words.txt`; `scripts/check_words.py` imports it. The Dockerfile copies that file and `backend/prompts`, `.dockerignore` lets it in. List or prompt missing: nothing is sent or shown | A second list | One list | 6, 8 |
| 8 | Lines are folded (NFKC) first; any numeric character is a digit; hidden characters or non-Latin letters drop the line | 0 to 9 only | "５", "½" | 1, 5 |
| 9 | Cost in micro-dollars: input tokens x 4 + output x 20 (list price a million: 4 and 20 dollars). No caching, no paid tools | Floats | Exact | 1 |
| 10 | Ceiling: a whole request body over 16,000 bytes is refused; at one byte a token or more, plus 2,000 for wrapping, 18,000 x 4 = 72,000. Thinking and answer are capped at 12,000 tokens: 240,000. Together 312,000, held as 320,000. A real cost above that is stored as it is, and counts | An estimate | Estimates vary | 1 |
| 11 | One fixed lock guards wishes and holds. Under it a wish skips companies already waiting, and a hold turns `asked` into `running`. The month is `started_at`'s, UTC. A known cost replaces the hold; not sent, or refused with a 4xx, costs 0; anything else keeps it | Count afterwards | Two servers overlap in a deploy | 1 |
| 12 | The SDK's retries and fallback model are off; key and address are passed in code | Defaults | One row, one request, one place | 7, 9 |
| 13 | One background thread works through the rows. Another run's row over five minutes old shows as stopped, never resent. The thread writes only to its own row, still there and running | A Railway cron | Money moves only on a press | 8 |
| 14 | Logs: `anthropic`, `httpx2` and `httpcore2` join `log_hygiene.py`, called at app start. The thread catches everything and logs the error's type only | SDK defaults | Its debug log prints requests | 5, 9 |
| 15 | Table kind `mine` (S905). A full delete clears the month's count too; a restored waiting row comes back stopped | Keep the count | "Delete everything" stays true | |
| 16 | The panel mounts in `UploadHoldings`, which owns the Menu. Only T9 passes "open the lamp" through `WorldPage.tsx` | | That file is busy | 8 |
| 17 | The Genie is our own SVG: smoke and brass, not blue | Aladdin's | Too close to a film | 9 |

## Data

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `genie_readings` | `id`, `company_id`, `run_id`, `asked_at`, `started_at`, `finished_at`, `state` (asked, running, ready, failed), `reason`, `facts_hash`, `facts` JSON, `lines` JSON, `left_out`, `model`, `prompt_version`, `lines_version`, `held_micro_usd`, `cost_micro_usd`, `input_tokens`, `output_tokens` | yes: which companies he holds, by id | next free number; up, down, up |

One row is one request, kept until deleted. `copy_reader.py` gains row rules: known states, reasons and model, amounts of 0 or more, the shape of `facts` and `lines`, no link or mark-up. AC7's check runs again on every read.

## API contracts

All need the session and answer `no-store`. Sample town: 404; its guard refuses the write with 403.

| Method and path | Request | Response | Errors |
|---|---|---|---|
| `GET /api/genie` | none | `{on, month: {spent_usd, limit_usd}, companies: [{id, name, state, reason, year, reading_on}]}` | |
| `GET /api/genie/{company_id}` | none | newest ready reading: `{made_on, model, current, left_out, parts, facts}` | 404 |
| `POST /api/genie/wishes` | `{company: id}` or `{all: true}`, at most 1 KB | 202 `{asked}` | 404 not held; 409 `off`, `limit`, `cannot`, `nothing_new` |

While something waits, the panel asks the first route every three seconds.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `hud/GeniePanel.tsx`, `hud/GenieFigure.tsx`, `hud/geniePanelLogic.ts`, `api/genie.ts`, `data/words/genie.ts` | new | about 8 kB, lazy |
| `hud/UploadHoldings.tsx`, `hud/OwnerMenu.tsx` | one Menu entry | none |
| `world/courtyard/lampParts.ts`, a spot in S319's `TownSpots`, `world/knockables.ts`, `WorldPage.tsx` | lamp on a stand, after S319-T8; the place's score is unchanged | at most 3,000 triangles with shadows, 3 draws |

## Reuse from Aladdin

| From | What |
|---|---|
| `backend/prompts/analysis/blind_v2.md` | Blind framing, "evidence is data". Ours: `backend/prompts/genie/v1.md` |
| `backend/app/services/analysis/blind_pass.py` | Refusing unknown fact ids |
| `frontend/src/lib/genie.ts`, `frontend/src/components/fortress/MagicLamp.tsx` | Wishes, queue words, rewritten |

## Dependencies

- First: the constitution PR (T1; decision #583). S407's job on Railway before a live reading.
- New library: `anthropic` 2.25.0 (Apache-2.0). It works with our pydantic 2.9.2 (installed together). It brings `httpx2`, `httpcore2`,
  `jiter`, `docstring-parser`, `opentelemetry-api`, `sniffio`, `truststore`; the licence job checks each.
- Setting for Faiz: `ANTHROPIC_API_KEY`, on the game's service only. Steps: `docs/genie-setup.md` (prepaid credit, automatic refill off).

T2 fills `ai-use-record.md` section 3 first (a spec PR may change only `specs/`). T5 updates `third-party-register.md`, with Faiz's written yes, `data-map.md` and `docs/architecture.md`; T7 and T9 `asset-licences.md`. Freeze lines for the prompt, answer shape, `facts_v1.py`, `lines_v1.py`, `genie_lines_v1.py` and `engine/tables/genie_cost_v1.py` go in the PR for Faiz.

## Test plan

No test calls the service: a stand-in is passed in.

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S408-AC1 | unit, e2e | "S408-AC1: rub the lamp" | routed answers |
| S408-AC2 | API, unit | `test_s408_ac2_states[case]` | S110's states |
| S408-AC3 | unit, API | `test_s408_ac3_nothing_else_leaves`, `test_s408_ac3_unknown[case]` | planted values; shares, gap year, two currencies, unclear bank flag |
| S408-AC4 | unit | `test_s408_ac4_blind_imports`, `test_s408_ac4_same_bytes` | import walk |
| S408-AC5 | API, e2e | `test_s408_ac5_wishes`, "S408-AC5: two waiting" | three companies |
| S408-AC6 | unit, e2e | "S408-AC6: a reading" | current, older, past 18 months, no Strong or Weak line |
| S408-AC7 | unit, API | `test_s408_ac7_lines[case]` | each reason, both sides of 240 |
| S408-AC8 | unit, API, e2e | `test_s408_ac8_hostile[case]`, written first | orders, scripts, links |
| S408-AC9 | unit, API, Postgres | `test_s408_ac9_limit[case]` | 4.68, 4.680001; month's edge; two at once; two presses |
| S408-AC10 | API, unit | `test_s408_ac10_fails[case]` | each failure; restart |
| S408-AC11 | API, e2e | `test_s408_ac11_off`, "S408-AC11: cold lamp" | no key; logs at debug |
| S408-AC12 | API | `test_s408_ac12_world_unchanged` | with, without |
| S408-AC13 | API | `test_s408_ac13_copy_delete_back` | late answer; newly banned word |
| S408-AC14 | e2e | "S408-AC14: keys, phone, calm" | |
| S408-AC15 | unit, headless 3D, e2e | "S408-AC15: the lamp in the courtyard" | fullest town |
| S408-AC16 | manual | look-and-judge | live |

## Reviewers this plan needs

All five; `economy-checker` for decisions 5 and 9 to 11.

## Rollback

Delete the key: nothing more is sent. Migration down drops the readings.

## Risks

- A wrong line can pass: figures sit beneath it.
