# S408 plan: The Genie

| | |
|---|---|
| Spec | `specs/408-the-genie/specification.md`, rev 1 |
| Spec issue | #567 |

## In plain words

A small helper on your computer fetches a wish and returns Ollama's
answer. It costs nothing; no outside company sees a figure. Small models err: check the figures.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Ollama with `qwen3:14b` on his computer; the model is a helper setting | Paid services | Faiz's choice | 7 |
| 2 | No company name or sector is sent | | No outside text | 5 |
| 3 | One blind pass | | Whys stay home | 4 |
| 4 | `brain/facts_v1.py` is pure: numbered facts in fixed order, and a SHA-256 over sent text, prompt and lines versions; "current" compares it. The returns record goes as fixed text ("4 of 5 years returned 10% or better"; unknown gives its plain reason, as `marks.ts` words it) | Send codes | `no_money` would be misread | 1, 2, 8 |
| 5 | Direction is for the newest year only, both from the report that speaks for it (`filing_lines` holds its comparative), next to each other by `fiscal_years`, each 350 to 380 days, same currency. "Same" is judged at the shown rounding. No pair, a year claimed twice, and share counts always (no split date is stored; the question warns of it): "not known" | Two reports | Restatements look like changes | 1, 2 |
| 6 | A Pydantic shape: four lists of `{text, facts}`, extra fields refused, six lines a part kept | Free text | Checkable | 5 |
| 7 | `engine/tables/genie_lines_v1.py` holds limits, amount and advice words; `brain/lines_v1.py` checks. `brain/banned.py` owns the one parser of `docs/compliance/banned-words.txt`; `scripts/check_words.py` imports it. The Dockerfile copies that file and `backend/prompts`, `.dockerignore` lets it in. List or prompt missing: nothing is sent or shown | A second list | One list | 6, 8 |
| 8 | Lines are folded (NFKC); any numeric character is a digit; hidden characters or non-Latin letters drop the line | 0 to 9 only | "５", "½" | 1, 5 |
| 9 | The helper calls out by HTTPS every 30 seconds, also from a second thread while Ollama works; no port opens | Aladdin's worker, which holds the database's password | This key opens one door | 9 |
| 10 | `tools/genie_helper.py` is one file, standard library only; Windows and Linux. It refuses an Ollama address off this computer, a cloud model (Ollama runs names ending in `cloud` elsewhere) and an app address without HTTPS. No proxy for Ollama, no redirects. Key and address come from environment variables, never arguments; it prints no key, question or answer. It gives up on Ollama after 25 minutes | | One thing to install: Python | 7, 9 |
| 11 | A wish locks the company's row and skips one already waiting. Fetching turns `asked` into `running` with a conditional update. A row running over 30 minutes shows as failed; its late answer is dropped | | No doubles | 8 |
| 12 | Ollama's `/api/chat`: `format` is our schema, `think` false, context 16,384, answer 4,000 tokens. Messages over 12,000 UTF-8 bytes in all are refused, so they fit (a token is at least one byte). An answer cut short is a failure | | Ollama silently cuts long prompts | 2 |
| 13 | The helper reports `ready`, `busy`, `no_ollama` or `no_model`; only `ready` gets a wish. Its last word is kept in memory; before the first it is `unknown` | A table | One server | 2, 8 |
| 14 | The door: `auth/helper_key.py` compares SHA-256 digests in constant time, before a body is read. No key, or under 32 characters: shut. `open_routes.py` gains a kind `helper` for its two paths. Over 64 KB received: 413. `model` must fit a short name pattern, here and on restore; states and reasons are fixed codes. An answer in another shape fails the wish at once. Errors are logged by type only | | A stolen key must not plant words | 5, 6, 9 |
| 15 | Table kind `mine` (S905). A restored waiting row comes back stopped | | Only a press starts it | |
| 16 | The panel mounts in `UploadHoldings`, which owns the Menu. Only T9 passes "open the lamp" through `WorldPage.tsx` | | That file is busy | 8 |
| 17 | The Genie is our own SVG: smoke and brass, not blue | Aladdin's | A film's | 9 |

## Data

| Table / field | Change | Real data? | Migration |
|---|---|---|---|
| `genie_readings` | `id`, `company_id`, `asked_at`, `started_at`, `finished_at`, `state` (asked, running, ready, failed), `reason`, `facts_hash`, `facts` JSON, `lines` JSON, `left_out`, `model`, `prompt_version`, `lines_version` | yes: which companies he holds, by id | next free number; up, down, up |

One row is one request, kept until deleted. `copy_reader.py` gains row rules: known states and reasons, the shape of `facts` and `lines`, no link or mark-up. AC7's check runs again on every read.

## API contracts

All but the door need the session and answer `no-store`. Sample town: 404; its guard refuses the write with 403.

| Method and path | Request | Response | Errors |
|---|---|---|---|
| `GET /api/genie` | none | `{on, helper, companies: [{id, name, state, reason, year, reading_on}]}` | |
| `GET /api/genie/{company_id}` | none | newest ready reading: `{made_on, model, current, left_out, parts, facts}` | 404 |
| `POST /api/genie/wishes` | `{company: id}` or `{all: true}`, at most 1 KB | 202 `{asked}` | 404 not held; 409 `off`, `cannot`, `nothing_new` |
| `POST /api/genie/helper/next` | `{state, model}`, key in a header | `{id, messages, schema}` | 204 none; 401 |
| `POST /api/genie/helper/{id}` | `{answer}` or `{failed}` | 204 | 401; 409 no longer waiting; 413 |

A waiting panel asks every three seconds.

## Frontend and 3D

| Item | Change | Budget effect |
|---|---|---|
| `hud/GeniePanel.tsx`, `hud/GenieFigure.tsx`, `hud/geniePanelLogic.ts`, `api/genie.ts`, `data/words/genie.ts` | new | about 8 kB, bundled |
| `hud/UploadHoldings.tsx`, `hud/OwnerMenu.tsx` | one Menu entry | none |
| `world/courtyard/lampParts.ts`, a spot in S319's `TownSpots`, `world/knockables.ts`, `WorldPage.tsx` | lamp on a stand, after S319-T8 | at most 3,000 triangles, 3 draws |

## Reuse from Aladdin

| From | What |
|---|---|
| `backend/prompts/analysis/blind_v2.md` | Blind framing. Ours: `backend/prompts/genie/v1.md` |
| `backend/app/providers/ollama_provider.py`, `backend/app/worker/runner.py` | Request shape, health check |
| `frontend/src/lib/genie.ts`, `frontend/src/components/fortress/MagicLamp.tsx` | Wishes, queue words |

## Dependencies

- First: the constitution PR (T1; decision #583). S407's job on Railway before a live reading.
- No new library. On his computer: Ollama (MIT), `qwen3:14b` (Apache-2.0); T11 checks both licences.
- S901 rev 3, in the Genie PR: AC2 becomes AC13, which adds "Two helper routes answer only to the helper's key; a session does not open them", and its tests are renamed.
- Setting for Faiz: `GENIE_HELPER_KEY`, the same on the game's service and his computer. Steps: `docs/genie-setup.md`.

Registers, freeze lines: `tasks.md`. Test files may pass 400 lines: each criterion's cases together.

## Test plan

| AC | Level | Test name | Fixture or data |
|---|---|---|---|
| S408-AC1 | unit, e2e | "S408-AC1: rub the lamp" | routed answers |
| S408-AC2 | API, unit | `test_s408_ac2_states[case]` | S110's states |
| S408-AC3 | unit, API | `test_s408_ac3_nothing_else_leaves`, `test_s408_ac3_unknown[case]`, `test_s408_ac3_helper_stays_home[case]` | planted values; shares, gap year, two currencies, unclear bank flag |
| S408-AC4 | unit | `test_s408_ac4_blind_imports`, `test_s408_ac4_same_bytes` | import walk |
| S408-AC5 | API, e2e | `test_s408_ac5_wishes`, "S408-AC5: two waiting" | three companies |
| S408-AC6 | unit, e2e | "S408-AC6: a reading" | current, older, past 18 months, no Strong or Weak line |
| S408-AC7 | unit, API | `test_s408_ac7_lines[case]` | each reason, both sides of 240 |
| S408-AC8 | unit, API, e2e | `test_s408_ac8_hostile[case]`, written first | orders, scripts, links |
| S408-AC9 | API, unit, Postgres | `test_s408_ac9_waits[case]` | silent, busy, unknown, no Ollama, no model; two helpers |
| S408-AC10 | API, unit | `test_s408_ac10_fails[case]` | 30 minutes; wrong shape; each failure |
| S408-AC11 | API, e2e | `test_s408_ac11_off`, "S408-AC11: cold lamp" | no key; logs at debug |
| S408-AC12 | API | `test_s408_ac12_world_unchanged` | with, without |
| S408-AC13 | API | `test_s408_ac13_copy_delete_back` | late answer; newly banned word |
| S408-AC14 | e2e | "S408-AC14: keys, phone, calm" | |
| S408-AC15 | unit, headless 3D, e2e | "S408-AC15: the lamp in the courtyard" | fullest town |
| S408-AC16 | API | `test_s408_ac16_door[case]` | every route; no, short, wrong key; redirect; size; model name |
| S408-AC17 | manual | look-and-judge | live |

## Reviewers this plan needs

All five.

## Rollback

Delete the key: it shuts.

## Risks

- A wrong line can pass: figures sit beneath it.
