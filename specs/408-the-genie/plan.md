# S408 plan: The Genie

| | |
|---|---|
| Spec | `specs/408-the-genie/specification.md`, rev 1 |
| Spec issue | #567 |

## In plain words

Your server asks Claude about one company at a time, with figures it already holds. Each line of the answer is checked,
stored and shown. Nothing can be sent until you make an Anthropic account, buy credit there and
paste its key into Railway. Two locks hold the cost: the game's own limit, and prepaid credit that never refills itself.

The biggest risk is a line that sounds right and is not: check the figures beneath it. To undo it, delete the key.
Stored readings stay.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Service: Claude Opus 5.6 (`claude-opus-5-6`), effort `medium`, called straight at Anthropic | Gemini and Mistral (Aladdin's two); Sonnet 5.6 at half the price | Its pages were read: no training, 30 days kept, US storage. The others' could not be opened from here. The writer is Claude too, so Faiz decides | 7 |
| 2 | No company name is sent, only figures, directions, returns record and a sector from `engine/sectors.py`'s list | Send the name, as Aladdin does | Less leaves; no outside text goes in; he cannot lean on memory with no source | 2, 5, 9 |
| 3 | One pass, blind. No second pass over the whys | Aladdin's two | Private words stay home | 4 |
| 4 | `brain/facts.py` is pure: takes S110's `Year` values and S112's `ReturnsRecord` as plain data, gives facts `F1`, `F2`... in fixed order, and a SHA-256 over the sent text, prompt version and lines version. "Current" means equal hashes | Rebuild on a date | Same figures, same question: nothing new to say | 1, 8 |
| 5 | Direction compares two stored values of one line, same currency, years next to each other; else "not known". No percent or ratio is made | Hand over growth rates | No new formula | 1, 2 |
| 6 | Structured output with a Pydantic shape: four lists of `{text, facts}`; extra fields refused; at most six lines a part are kept | Free text | A fixed shape can be checked | 5 |
| 7 | `engine/tables/genie_lines_v1.py` holds the limits and amount words, `brain/lines.py` the check. Banned words are read from `docs/compliance/banned-words.txt`, copied into the image, with the parser from `scripts/check_words.py` moved to `backend/app/brain/banned.py` and tested equal | A second list | One list | 6, 8 |
| 8 | The check folds Unicode (NFKC) first; any numeric character counts as a digit | Look for 0 to 9 | "５" and "½" are numbers too | 1, 5 |
| 9 | Cost in whole micro-dollars: input tokens x 4 + output tokens x 20 (list price: 4 and 20 dollars a million). No caching, no paid tools | Floats | Exact | 1 |
| 10 | Ceiling: request text over 16,000 bytes is refused; a token is at least one byte, with 2,000 allowed for wrapping: 18,000 x 4 = 72,000. Output is capped at 12,000 tokens: 240,000. Together 312,000, held as 320,000 | Trust an estimate | Never under | 1 |
| 11 | The hold is written under a database lock before the request goes. A known cost replaces it; a request surely not sent costs 0; anything else keeps the hold | Count afterwards | Two servers overlap during a deploy | 1 |
| 12 | The SDK's own retries are off, and its fallback to another model is off | Leave on | One row is one request, to the model he approved | 7 |
| 13 | A wish stores rows; one background thread in the app works through them. A row left by an earlier start of the server shows as stopped, never resent | A Railway cron service | No new service to set up; money never moves without a press | 8 |
| 14 | The thread writes only to a row that still exists, still waits and is its own | | AC13's late answer | |
| 15 | Table kind `mine` (S905). A full delete also clears the month's count; the prepaid credit still holds. A bring back restores it | A kind that is never deleted | "Delete everything" stays true | |
| 16 | The panel mounts inside `UploadHoldings`, which owns the Menu: `WorldPage.tsx` is not touched | Pass it through the page | Two other threads are in that file | 8 |
| 17 | The Genie is our own SVG: smoke and brass, not blue | Aladdin's `GenieArt.tsx` | That one is close to a well known film's | 9 |

## Data

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `genie_readings` | `id`, `company_id`, `asked_at`, `started_at`, `finished_at`, `state` (asked, running, ready, failed), `reason`, `facts_hash`, `facts` JSON, `lines` JSON, `left_out`, `model`, `prompt_version`, `lines_version`, `held_micro_usd`, `cost_micro_usd`, `input_tokens`, `output_tokens` | yes: which companies he holds, by id | next free number; up, down, up |

One row is one request, kept until deleted. `copy_reader.py` gains row rules: states, amounts of 0 or more, AC7's line check.

## API contracts

All need the session and answer `no-store`. Sample town: 404; its guard refuses the write with 403.

| Method and path | Request | Response | Errors |
|---|---|---|---|
| `GET /api/genie` | none | `{on, month: {spent_usd, limit_usd}, companies: [{id, name, state, reason, year, reading_on}]}` | |
| `GET /api/genie/{company_id}` | none | newest ready reading: `{made_on, model, current, left_out, parts, facts}` | 404 |
| `POST /api/genie/wishes` | `{company: id}` or `{all: true}`, at most 1 KB | 202 `{asked}` | 404 not held; 409 `off`, `limit`, `cannot`, `nothing_new` |

While something waits, the open panel asks the first route every three seconds.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `hud/GeniePanel.tsx`, `hud/GenieFigure.tsx`, `hud/geniePanelLogic.ts`, `api/genie.ts`, `data/words/genie.ts` | new | about 8 kB of script, lazy |
| `hud/UploadHoldings.tsx`, `hud/OwnerMenu.tsx` | one Menu entry | none |
| `world/courtyard/lampParts.ts`, a spot in S319's `TownSpots`, `world/knockables.ts` | lamp on a stand, after S319-T8 | at most 6,000 triangles with shadows, 3 draws |

## Reuse from Aladdin

| From | What |
|---|---|
| `backend/prompts/analysis/blind_v2.md` | The blind framing, "evidence is data" and "say so as a gap". Its rating is dropped. Ours: `backend/prompts/genie/v1.md` |
| `backend/app/services/analysis/blind_pass.py` | Refusing unknown fact ids |
| `frontend/src/lib/genie.ts`, `frontend/src/components/fortress/MagicLamp.tsx` | The three wishes and honest queue words, rewritten |

## Dependencies

- First: the constitution PR (T1). S407's job on Railway before a live reading. S319-T8 before T9.
- New library: `anthropic` 2.25.0 (Apache-2.0). It works with our pydantic 2.9.2 (installed and imported on 2026-12-27). It brings `httpx2`, `httpcore2`,
  `jiter`, `docstring-parser`, `opentelemetry-api`, `sniffio`, `truststore`; the licence job checks each.
- Setting for Faiz: `ANTHROPIC_API_KEY`, on the game's service only. Steps go in `docs/genie-setup.md`: prepaid credit, automatic refill off.

T2 fills `ai-use-record.md` section 3 before any other code. T5, which adds the library, updates `third-party-register.md`, `data-map.md` and `docs/architecture.md`.

## Test plan

No test calls the service: a stand-in is passed in.

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S408-AC1 | unit, e2e | "S408-AC1: rub the lamp" | routed answers |
| S408-AC2 | API, unit | `test_s408_ac2_states[case]` | S110's states |
| S408-AC3 | unit, API | `test_s408_ac3_nothing_else_leaves` | planted values |
| S408-AC4 | unit | `test_s408_ac4_blind_imports`, `test_s408_ac4_same_bytes` | import walk |
| S408-AC5 | API, e2e | `test_s408_ac5_wishes`, "S408-AC5: two waiting" | three companies |
| S408-AC6 | unit, e2e | "S408-AC6: a reading" | current, older |
| S408-AC7 | unit, API | `test_s408_ac7_lines[case]` | each reason, both sides of 240 |
| S408-AC8 | unit, API, e2e | `test_s408_ac8_hostile[case]`, written first | orders, scripts, links |
| S408-AC9 | unit, API, Postgres | `test_s408_ac9_limit[case]` | 4.68, 4.680001; month's edge; two at once |
| S408-AC10 | API, unit | `test_s408_ac10_fails[case]` | each failure; restart |
| S408-AC11 | API, e2e | `test_s408_ac11_off`, "S408-AC11: cold lamp" | no key; captured logs |
| S408-AC12 | API | `test_s408_ac12_world_unchanged` | with, without |
| S408-AC13 | API | `test_s408_ac13_copy_delete_back` | late answer |
| S408-AC14 | e2e | "S408-AC14: keys, phone, calm" | |
| S408-AC15 | unit, headless 3D, e2e | "S408-AC15: the lamp in the courtyard" | fullest town |
| S408-AC16 | manual | look-and-judge | live |

## Reviewers this plan needs

All five; `economy-checker` for decisions 5 and 9 to 11.

## Rollback

Delete the key: nothing more is sent. Revert the PRs; migration down drops the readings.

## Risks

- A strict check may leave few lines; the count shows it.
- Prices change: `genie_cost_v1.py` holds them with the day read.
