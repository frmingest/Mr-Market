# S408: The Genie

| | |
|---|---|
| Spec issue | #567 |
| Area | agentic |
| Roadmap sprint | Backlog |
| Written by | main session |

## In plain words

Rub the lamp and the Genie comes, as in Aladdin. An AI reads a company's yearly figures and says what looks strong,
weak or missing, and what to ask next. It never says what to do. You approve the service, what it sees and its cost.

## User stories

- **S408-US1.** As the owner, I want a second pair of eyes on a company.
- **S408-US2.** As the owner, I want to check him against the figures.
- **S408-US3.** As the owner, I want to know what leaves, and the cost.

## Words used here

| Word | Meaning |
|---|---|
| Facts | S110-AC4's figures, each one's direction since the year before, and S112's returns record |
| Reading | One stored answer: Strong, Weak, Missing, Ask next |
| Can be studied | Held, with a read report not past 18 months (S407) |
| Current | Made from today's facts and question |

## Acceptance criteria

### S408-AC1 (US1): rub the lamp

- **Given** the real town, yard or Plain view
- **When** he presses "Rub the lamp" in the Menu
- **Then** the Genie's panel shows his picture, what leaves the game, this month's spending and three wishes: "Study one company",
  "Awaken the towers" (all that can be studied), "What you told me" (stored readings); nothing is sent
- Test level: unit, e2e

### S408-AC2 (US1): who can be studied

- **Given** companies in each of S110-AC3's states, one past 18 months, one with a current reading
- **When** he picks "Study one company"
- **Then** all are listed; one that cannot be studied shows S110's reason, no button; a current one says "Studied. Nothing new
  since", opens its reading and cannot be asked again
- Test level: API, unit

### S408-AC3 (US3): what leaves the game

- **Given** a company with name, ticker, ISIN, quantity, cash, price, worth range, mood and why
- **When** it is studied
- **Then** the request holds only our fixed question, its facts with year and currency, and its sector if on our own list
- Test level: unit, API

### S408-AC4 (US1): blind to the owner's view

- **Given** a company with and without a why
- **When** its request is built
- **Then** both are the same byte for byte, and no import of that code reaches whys, look backs or the Book
- Test level: unit

### S408-AC5 (US1): making a wish

- **Given** three he can study, one current
- **When** he presses "Awaken the towers"
- **Then** two are asked, one after the other; the panel says "2 waiting. Nothing is read yet.";
  a second press asks nothing more; results show by themselves; nothing calls him back
- Test level: API, e2e

### S408-AC6 (US1, US2): a reading

- **Given** a stored reading
- **When** he opens it
- **Then** its four parts show, each line above the stored figures it names; also "Written by AI (Claude)", the
  day, and "He can be wrong: check the figures"
- **And** one not current says "From older figures" and may be asked again; an empty part: "Nothing said"
- Test level: unit, e2e

### S408-AC7 (US2): only lines that pass

- **Given** an answer
- **When** it arrives
- **Then** a line is left out if it holds a digit, an amount word ("doubled", "half", "million"), a banned word, a link or mark-up; is
  empty or over 240 characters; names an unknown fact; or, under Strong or Weak, names none
- **And** the panel counts those left out; with no Strong or Weak line it says "Nothing he said passed the checks"
- Test level: unit, API

### S408-AC8 (US3): hostile text stays text

- **Given** a name and sector that read as orders, and answers holding orders, scripts, links or extra fields
- **When** the company is studied
- **Then** neither is sent; a fixed answer shape and AC7 stop the rest; nothing runs or opens
- Test level: unit, API, e2e

### S408-AC9 (US3): the spending limit

- **Given** a limit of 5.00 US dollars a calendar month (UTC), at most 0.32 a request
- **When** one is about to go
- **Then** it goes only if the month's spending plus 0.32 is at most 5.00; else "The month's limit is reached"
- **And** spending is the service's own token count at list price; an unknown cost counts as 0.32; two at once cannot share it
- Test level: unit, API, also on Postgres in CI

### S408-AC10 (US1): when it fails

- **Given** a wish waits
- **When** the service takes over two minutes, fails, refuses or stops short; or the server restarts
- **Then** it says "The magic fizzled" and why; an older reading stays; nothing is asked again until he presses
- Test level: API, unit

### S408-AC11 (US3): off until he turns it on

- **Given** no service key; then no session; then the sample town
- **When** the lamp or its routes are used
- **Then** "The lamp is cold. No key is set.", stored readings still open; then 401; then no lamp, and 404; logs hold no company, fact, answer or key; the browser gets no key
- Test level: API, e2e

### S408-AC12 (US1): an opinion, never a fact

- **Given** a town with and without readings
- **When** its world, marks, Book and nightly frame are built
- **Then** they are the same; nothing is earned
- Test level: API

### S408-AC13 (US3): save, delete, bring back

- **Given** readings, one waiting
- **When** he saves, deletes or restores his data (S905)
- **Then** readings and costs follow; a late answer after a delete is thrown away; a copy with a line AC7 stops is refused
- Test level: API

### S408-AC14 (US1): keys, phone, calm

- **Given** keys only, a screen reader, a 390 x 844 phone or reduced motion
- **When** he opens a reading
- **Then** focus moves in and back, Esc closes, each line is read once, targets are 44 px or more, nothing moves under reduced
  motion; fixed words are 90 or fewer
- Test level: e2e

### S408-AC15 (US1): the lamp in the courtyard

- **Given** S319's courtyard
- **When** he stands within 2 m of the brass lamp
- **Then** the plate says "The lamp" and "Rub it (K)"; K or a click opens AC1's panel; the lamp never changes or overlaps;
  S319-AC12's caps hold
- Test level: unit, headless 3D, e2e

### S408-AC16 [manual] (US1, US2): Faiz looks

- **Given** the live app with his key
- **When** two companies are studied
- **Then** no line says what to do, and the bill fits the panel's
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | "Upload your holdings first" |
| Unknown data | A missing figure is "not found", never 0 |
| Error or offline | AC10 |
| First, return visit | AC5, AC6 |
| Phone, motion, reader | AC14 |

## Constraints

- Rules 1, 2, 4 to 9. First, a constitution PR wakes rule 4.

## Dependencies

- **S407**: its weekend job must have run. **S319**: AC15 only.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: no rating, price or advice goes in or out. He can ask again only when figures change |
| **Data check.** | New: the facts go to Anthropic (US), kept 30 days, not trained on. They are public, but could be matched to a company. Stored here: readings, costs |
| **Truth check.** | Code computes every number; AI lines hold none. A line can still be wrong: AC6 says so |
| **Name check.** | Folk tale words; the figure is ours, from no film |

**Game page fields:** Verb: rub. Real fact: none. Identity target: 2. Main task: open a reading, 4 taps.

## Out of scope

- Aladdin's "Strong Buy" to "Avoid" rating (rule 6); the moat, which needs the report's words; his whys; followed companies; funds; chat.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-27 | Which service? | Recommended: Claude Opus 5.6, by Anthropic | open: Faiz | all |
| 2 | 2026-12-27 | It sees? | Recommended: public figures, sector | open: Faiz | AC3 |
| 3 | 2026-12-27 | Spending limit? | Recommended: 5 US dollars a month | open: Faiz | AC9 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-27 | First version | all | spec PR |
