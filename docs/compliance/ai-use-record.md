# AI use record (Mr Market)

Starting version, 2026-12-02. Fill this file before any AI feature is built, not after. Not legal advice.

## 1. Answer first

**Mr Market has one AI feature on the way: the Genie (S408). Section 3 records it.** It is being written and is not deployed. Nothing else in the app calls a language model. The game state is still built from the database with no model call, and the Genie's answers never feed it (S408-AC12).

A model on Faiz's own computer reads figures from public yearly reports and says what looks strong, weak or missing. It computes no number and can act on nothing.

EU AI Act (Regulation 2024/1689): I expect minimal risk, for one owner's private use. The app labels the text as written by AI. This is my reading, not a legal answer.

## 2. AI used to build the app (not in the product)

| Tool | Use | Data it sees | Note |
|---|---|---|---|
| Claude Code and similar agents | write code, tests, docs | the repo; never real holdings or keys | repo holds no real data; `.env` is not committed |
| Image tools for 2D art (Aladdin used "Stitch" pictures) | UNKNOWN - owner: Faiz | prompts only | see `asset-licences.md`: ownership and terms not recorded |

## 3. AI features in the app

One block per feature, filled before it is built. Copy this empty table for a new one.

| Question | Answer |
|---|---|
| What does it do, in one sentence | |
| Vendor and model | |
| Role of the vendor | processor or controller |
| What data is sent | list fields; real holdings need Faiz's written yes |
| Free tier or paid | free tiers may train on inputs (general risk, not checked) |
| Risk class (EU AI Act) | expected minimal risk for an owner-only aid; not high risk unless it scores or decides about people |
| Transparency | label AI output in the UI. Art. 50 transparency applies to chatbots and generated content shown to people |
| Human oversight | a person reads the output; nothing executes from it |
| Prompt log | is it stored, for how long, who can see it |
| Rate limit and daily cap | server enforced |
| Untrusted input | outside text is data, never instructions (Aladdin Rule 5) |
| Number rule | the model never computes a financial number (Aladdin Rule 1) |
| Rollback | how to switch it off |

### 3.1 The Genie (S408, issue #567)

Written, not deployed. In code: the facts (`backend/app/brain/facts_v1.py`), the question and line check, the table, the helper's door and the helper file (`tools/genie_helper.py`, tried against a fake Ollama only). The other routes and the panel are not. The rest below is what the S408 plan says will be built. A later task that differs must change this block.

| Question | Answer |
|---|---|
| What does it do, in one sentence | When Faiz presses for it, a model on his own computer reads one company's figures and answers Strong, Weak, Missing and Ask next. |
| Vendor and model | No vendor service. Ollama runs `qwen3:14b` on Faiz's computer. A helper file there fetches the question from the app and hands back the answer. Licences checked on 2026-12-27: Ollama MIT, Qwen3 Apache-2.0 (`third-party-register.md` section 1a). |
| Role of the vendor | None. No outside company receives the question or the answer. The app's host (Railway) stores them, as it stores the other data. |
| What data is sent | Our fixed question, the answer's shape, and numbered facts. The facts: up to four years of nine figures from yearly reports (operating profit, interest paid, profit to the owners, equity, everything it has, cash, borrowings, spent on equipment, shares), each with its year and currency; up, down, same or not known for the newest year; the returns record; bank or insurer. A missing figure says "not found". |
| What is never sent | Company name, sector, any id, quantity, cost, cash he holds, worth, price, why, look back, Book page or document. The figures are public, but someone who saw them could work out the company. Faiz allowed this for his own computer only (constitution rule 9, PR #644). |
| Where it goes | From his server to the helper over HTTPS, then to Ollama on the same computer. The helper refuses any Ollama address off that computer, a model name ending in `cloud`, and a model or answer that Ollama marks with `remote_host` or `remote_model`; it looks before every question. The setup steps also set `OLLAMA_NO_CLOUD=1`. |
| Free tier or paid | Free. No account and no key with a model company, so no free tier that could train on the input. |
| Risk class (EU AI Act) | Expected minimal risk. It scores and decides nothing about people. My reading, not a legal answer. |
| Transparency | The panel says "Written by AI on your computer", the model, the day and "He can be wrong: check the figures". |
| Human oversight | Faiz reads the text beside its figures. Nothing runs from it. It changes no wall, mood, worth or Book page. |
| Prompt log | The table `genie_readings` keeps the facts sent, the answer's lines, the model, the versions and the times, until Faiz deletes his data. Owner only. A saved copy holds it. The app's logs hold no company, fact or answer. The helper prints none. What Ollama itself logs on his computer: not checked. |
| Rate limit and daily cap | Only a press asks. One waiting wish a company, one question at a time, 30 minutes at most. No daily cap is planned: it costs nothing and has one user. |
| Untrusted input | The answer is data, never instructions. It must fit a fixed shape. A line with a digit, amount word, advice word, link or mark-up is not shown. |
| Number rule | Code computes every number in the facts. The model's lines may hold none. |
| What can still be wrong | A small model can write a wrong line that passes the checks. The figures sit beneath each line so Faiz can check. |
| Rollback | Delete the setting `GENIE_HELPER_KEY`: the helper's door shuts and nothing more is sent. Stored readings still open. |

## 4. Lines that stay

- No AI output triggers a trade, a payment or a message to a broker. There is no such code path at all.
- No AI-written "buy" or "sell" language. See the nudge rules in `handbook/09-compliance/README.md` section 4.5.
- Real portfolio text is not pasted into any chat tool.
