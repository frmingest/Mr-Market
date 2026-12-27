# S408: The Genie

| | |
|---|---|
| Spec issue | #567 |
| Area | agentic |
| Roadmap sprint | Backlog |
| Written by | main session |

## In plain words

Rub the lamp and an AI on your computer studies a company's yearly figures.

## User stories

- **S408-US1.** As the owner, I want a second opinion.
- **S408-US2.** As the owner, I want to check it against figures.
- **S408-US3.** As the owner, I want nothing to leave my server and computer.

## Words used here

| Word | Meaning |
|---|---|
| Facts | S110-AC4's figures, the newest year's directions, S112's returns record, and whether it is a bank or insurer |
| Reading | A stored answer: Strong, Weak, Missing, Ask next |
| Helper | A program on his computer that takes a wish to Ollama there |
| Can be studied | Held, with a read report not past 18 months (S407) |
| Current | Made from today's facts and question, with a Strong or Weak line |

## Acceptance criteria

### S408-AC1 (US1): rub the lamp

- **Given** the real town (not a land)
- **When** he presses "Rub the lamp" in the Menu
- **Then** the Genie's panel shows the helper's state ("Awake", "Not heard from yet" or AC9's words) and three wishes: "Study one company",
  "Awaken the towers" (all that can be), "What you told me" (stored readings); nothing is asked yet
- Test level: unit, e2e

### S408-AC2 (US1): who can be studied

- **Given** companies in each of S110-AC3's states, one past 18 months, one current
- **When** he picks "Study one company"
- **Then** one that cannot be studied shows S110's reason, no button; a current one says "Studied. Nothing new
  since" and opens
- Test level: API, unit

### S408-AC3 (US3): what the AI reads

- **Given** a company with every private field filled, and a why
- **When** it is studied
- **Then** the helper gets only our fixed question and its facts with year and currency; it asks only the Ollama beside it, never a cloud model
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
- **Then** its four parts show, each line above its figures; also "Written by AI on your computer", its model, the
  day, "He can be wrong: check the figures"
- **And** one from other facts or question, or past 18 months, says "From older figures"; any not current may be asked again; an empty part: "Nothing said"
- Test level: unit, e2e

### S408-AC7 (US2): only lines that pass

- **Given** an answer
- **When** it arrives, and each time it is shown
- **Then** a line is left out if it holds a digit; an amount word ("ten", "half", "million" and their like); a banned or advice word
  ("should", "cheap", "you" and their like); a link or mark-up; is empty or over 240 characters; names a fact that was not sent; or, under Strong or
  Weak, names no fact with a value
- **And** the panel counts them; with no Strong or Weak line: "Nothing he said passed the checks"
- Test level: unit, API

### S408-AC8 (US3): hostile text stays text

- **Given** a name that reads as orders, and answers with orders, scripts, links or extra fields
- **When** it is studied
- **Then** the name stays home; a fixed shape and AC7 stop the rest; nothing runs
- Test level: unit, API, e2e

### S408-AC9 (US1): when his computer sleeps

- **Given** a wish, and a helper silent for two minutes, or one that says why it cannot ask
- **When** he looks
- **Then** it says "Your computer is asleep. The wish waits.", or "Ollama is not running", or "The model is missing"
- **And** a helper at work is awake; once ready, it takes the oldest wish first; two helpers never take one wish
- Test level: API, unit, also on Postgres in CI

### S408-AC10 (US1): when it fails

- **Given** a wish the helper has taken
- **When** no answer comes in 30 minutes, or Ollama fails, stops short or answers in another shape
- **Then** it says "The magic fizzled" and why; older readings stay; only a press asks again
- Test level: API, unit

### S408-AC11 (US3): off until he turns it on

- **Given** no helper key, or one under 32 characters; then no session; then the sample town
- **When** the lamp or its routes are used
- **Then** "The lamp is cold. No helper is set up.", stored readings still open; then 401; then no lamp, reads 404, writes 403; logs and browser hold no key; logs no company, fact or answer
- Test level: API, e2e

### S408-AC12 (US1): an opinion, never a fact

- **Given** a town with, without readings
- **When** world, marks, Book and nightly frame are built
- **Then** they are the same
- Test level: API

### S408-AC13 (US3): save, delete, bring back

- **Given** readings, one waiting
- **When** he saves, deletes or restores his data (S905)
- **Then** readings follow; a late answer after a delete is thrown away; a restored wish is never sent; a malformed copy is refused; a line AC7 now stops is hidden
- Test level: API

### S408-AC14 (US1): keys, phone, calm

- **Given** keys, a 390 x 844 phone or reduced motion
- **When** he opens a reading
- **Then** focus moves in and back, Esc closes, targets are 44 px or more, nothing moves under reduced
  motion; each step shows 35 fixed words or fewer
- Test level: e2e

### S408-AC15 (US1): the lamp in the courtyard

- **Given** S319's courtyard, the brass lamp within 15 m of arrival
- **When** he stands within 2 m of it
- **Then** the plate says "The lamp" and "Rub it (K)"; K or a click opens AC1's panel;
  S319-AC12's caps hold
- Test level: unit, headless 3D, e2e

### S408-AC16 (US3): the helper's door

- **Given** a request with the helper's key, a wrong key or none
- **When** it reaches a route
- **Then** the key can only fetch a question, report its state and hand in an answer; every other guarded route is 401; his session does not open the door
- Test level: API

### S408-AC17 [manual] (US1, US2): Faiz looks

- **Given** the live app and his computer
- **When** two companies are studied
- **Then** no line advises, and the facts bear them out
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | "Upload holdings first" |
| Unknown data | AC3 |

## Constraints

- First, a constitution PR (T1, for decision #583) wakes rule 4 and names the local model.

## Dependencies

- **S407**, **S319** (AC15), **S901** (its rev 3 opens the door).

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no rating or price goes in or out; AC7 stops advice |
| **Data check.** | No outside company sees anything: his server sends the figures to his computer |
| **Truth check.** | Code computes every number; AI lines hold none |
| **Name check.** | Ours, from no film |

**Game page fields:** Verb: rub. Identity target: no new place. Main task: study all from the lamp, 2 taps.

## Out of scope

- Aladdin's rating (rule 6); the moat; followed companies; funds.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-27 | Which AI? | Ollama, like Aladdin | Faiz | all |
| 2 | 2026-12-27 | Which model? | `qwen3:14b`, Aladdin's | recommended | AC3 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-27 | First version | all | spec PR |
