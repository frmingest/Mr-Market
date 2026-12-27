# S408: The Genie

| | |
|---|---|
| Spec issue | #567 |
| Area | agentic |
| Roadmap sprint | Backlog |
| Written by | main session |

## In plain words

Rub the lamp and an AI studies a company's yearly figures. It says what looks strong, weak or missing.

## User stories

- **S408-US1.** As the owner, I want a second opinion on a company.
- **S408-US2.** As the owner, I want to check it against the figures.
- **S408-US3.** As the owner, I want to know what leaves and costs.

## Words used here

| Word | Meaning |
|---|---|
| Facts | S110-AC4's figures, the newest year's directions, S112's returns record, and whether it is a bank or insurer |
| Reading | A stored answer: Strong, Weak, Missing, Ask next |
| Can be studied | Held, with a read report not past 18 months (S407) |
| Current | Made from today's facts and question, with a Strong or Weak line |

## Acceptance criteria

### S408-AC1 (US1): rub the lamp

- **Given** the real town (yard, courtyard or Plain view; not a land)
- **When** he presses "Rub the lamp" in the Menu
- **Then** the Genie's panel shows this month's spending and three wishes: "Study one company",
  "Awaken the towers" (all that can be studied), "What you told me" (stored readings); "What leaves?" shows AC3 in words; nothing is sent
- Test level: unit, e2e

### S408-AC2 (US1): who can be studied

- **Given** companies in each of S110-AC3's states, one past 18 months, one with a current reading
- **When** he picks "Study one company"
- **Then** one that cannot be studied shows S110's reason, no button; a current one says "Studied. Nothing new
  since" and opens
- Test level: API, unit

### S408-AC3 (US3): what leaves the game

- **Given** a company with every private field filled, and a why
- **When** it is studied
- **Then** the request holds only our fixed question and its facts with year and currency
- **And** a missing figure is sent as "not found"; an unclear direction or bank flag as "not known"
- Test level: unit, API

### S408-AC4 (US1): blind to the owner's view

- **Given** a company with and without a why
- **When** its request is built
- **Then** both are the same byte for byte; its code cannot reach whys, look backs or the Book
- Test level: unit

### S408-AC5 (US1): making a wish

- **Given** three he can study, one current
- **When** he presses "Awaken the towers"
- **Then** two are asked, one after the other; before the first result the panel says "2 waiting. Nothing is read yet.";
  a second press asks nothing more; results show unasked
- **And** with none to ask it says "Nothing new to study"; with none stored, "Nothing yet"
- Test level: API, e2e

### S408-AC6 (US1, US2): a reading

- **Given** a stored reading
- **When** he opens it
- **Then** its four parts show, each line above the figures it was made from; also "Written by AI (Gemini)", the
  day, "He can be wrong: check the figures"
- **And** one from other facts or question, or past 18 months, says "From older figures"; one not current may be asked again if it can be studied; an empty part: "Nothing said"
- Test level: unit, e2e

### S408-AC7 (US2): only lines that pass

- **Given** an answer
- **When** it arrives, and each time it is shown
- **Then** a line is left out if it holds a digit; an amount word (two to twelve, half, double, million and their like); a banned or advice word
  ("should", "consider", "cheap", "you" and their like); a link or mark-up; is empty or over 240 characters; names a fact that was not sent; or, under Strong or
  Weak, names no fact with a value
- **And** the panel counts those left out; with no Strong or Weak line: "Nothing he said passed the checks"
- Test level: unit, API

### S408-AC8 (US3): hostile text stays text

- **Given** a name that reads as orders, and answers holding orders, scripts, links or extra fields
- **When** the company is studied
- **Then** the name is not sent; a fixed answer shape and AC7 stop the rest; nothing runs or opens
- Test level: unit, API, e2e

### S408-AC9 (US3): the spending limit

- **Given** a limit of 5.00 US dollars a calendar month (UTC), at most 0.24 a request
- **When** one is due
- **Then** it goes only if the month's spending plus 0.24 is at most 5.00; else all waiting say "The month's limit is reached"
- **And** spending is the service's own token count at list price; an unknown cost counts as 0.24; two at once cannot share it; AC13 can lower
  the count, so Google's own monthly cap is the second lock
- Test level: unit, API, also on Postgres in CI

### S408-AC10 (US1): when it fails

- **Given** a wish waits
- **When** the service takes over two minutes, fails or stops short; or the server restarts
- **Then** it says "The magic fizzled" and why; an older reading stays; only a press asks again
- Test level: API, unit

### S408-AC11 (US3): off until he turns it on

- **Given** no service key; then no session; then the sample town
- **When** the lamp or its routes are used
- **Then** "The lamp is cold. No key is set.", stored readings still open; then 401; then no lamp, reads 404, writes 403; logs hold no company, fact, answer or key; the browser gets no key
- Test level: API, e2e

### S408-AC12 (US1): an opinion, never a fact

- **Given** a town with and without readings
- **When** world, marks, Book and nightly frame are built
- **Then** they are the same
- Test level: API

### S408-AC13 (US3): save, delete, bring back

- **Given** readings, one waiting
- **When** he saves, deletes or restores his data (S905)
- **Then** readings and costs follow; a late answer after a delete is thrown away; a restored wish is never sent; a malformed copy is refused, but a line AC7 now stops is only hidden
- Test level: API

### S408-AC14 (US1): keys, phone, calm

- **Given** keys, a screen reader, a 390 x 844 phone or reduced motion
- **When** he opens a reading
- **Then** focus moves in and back, Esc closes, targets are 44 px or more, nothing moves under reduced
  motion; each step shows 35 fixed words or fewer
- Test level: e2e

### S408-AC15 (US1): the lamp in the courtyard

- **Given** S319's courtyard, the brass lamp in view within 15 m of arrival
- **When** he stands within 2 m of it
- **Then** the plate says "The lamp" and "Rub it (K)"; K or a click opens AC1's panel;
  S319-AC12's caps hold
- Test level: unit, headless 3D, e2e

### S408-AC16 [manual] (US1, US2): Faiz looks

- **Given** the live app with his key
- **When** two companies are studied
- **Then** no line advises, and the bill fits the panel's
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | "Upload holdings first" |
| Unknown data | AC3 |
| First visit, return | AC5, AC6 |

## Constraints

- First, a constitution PR (T1, answering decision #583) wakes rule 4 and lets rule 9 send unnamed public figures.

## Dependencies

- **S407**, **S319** (AC15).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no rating or price goes in or out; AC7 stops advice |
| **Data check.** | New: the facts go to Google, kept 55 days in any country, not trained on. It could tell from them which companies he holds |
| **Truth check.** | Code computes every number; AI lines hold none |
| **Name check.** | Ours, from no film |

**Game page fields:** Verb: rub. Identity target: no new place. Main task: study all from the lamp, 2 taps.

## Out of scope

- Aladdin's rating (rule 6); the moat; followed companies; funds; chat.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-27 | Which service? | Not Claude (Faiz). Recommended: Gemini Neon, by Google | open: Faiz | all |
| 2 | 2026-12-27 | It sees? | Recommended: public figures, no name | open: Faiz | AC3 |
| 3 | 2026-12-27 | Spending limit? | Recommended: 5 US dollars a month | open: Faiz | AC9 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-27 | First version | all | spec PR |
