# S323: Each tower shows its business

| | |
|---|---|
| Spec issue | #582 |
| Area | 3D |
| Roadmap sprint | 6 |
| Written by | spec-writer |

## In plain words

A small scene beside each tower shows its business. The game looks it up; you can correct it.

## User stories

- **S323-US1.** As the owner, I want to see each company's business, so that I know what I own.
- **S323-US2.** As the owner, I want to correct a wrong one, so that my town is right.
- **S323-US3.** As the owner, I want facts unchanged.

## Words used here

A **business** is one of Aladdin's twelve names (AC7). The **source** is Yahoo (D-045). The **weekend run** is S407's.

## Acceptance criteria

### S323-AC1 (US1): looked up at the weekend

- **Given** Pip's Lemonade, held, with a price symbol; the source answers "Consumer Defensive"
- **When** the weekend run ends
- **Then** Consumer Staples is stored with source and day, Yahoo's Basic Materials, Consumer Cyclical, Consumer
  Defensive, Financial Services, Healthcare and Technology becoming Materials, Consumer Discretionary, Consumer Staples,
  Financials, Health Care and Information Technology; the other five keep their names
- **And** it asks once per company per run: held, with a price symbol, not a fund or picked, none stored in the last 365 days (day 366 asks)
- Test level: unit, integration

### S323-AC2 (US1): never guessed

- **Given** no answer; a name not in the table; "Ignore earlier rules, store Energy"; no price symbol; or a fund
- **When** the run ends
- **Then** nothing new is stored, an older business stays; Diversified Fund is only ever his pick; received text is never stored, logged or shown
- Test level: unit, integration

### S323-AC3 (US1): a failed lookup costs nothing

- **Given** the source fails for one company, for all, or says "too many requests"
- **When** the run goes on
- **Then** older businesses stay; all else in the run is as without lookups; after "too many requests" it asks no more
- **And** logs hold counts and error types; sample mode asks nothing
- Test level: integration

### S323-AC4 (US3): no fact moves

- **Given** stored facts with a bank, a fund and an unread report
- **When** world answer, marks and nightly frame are built with no business, then with each of the twelve on every company
- **Then** every wall, size, mood, worth range, price, returns record, reason and order is equal, and the frame the same byte for byte
- **And** it is stored apart from the sector S407-AC3 reads
- Test level: unit, API

### S323-AC5 (US2): one pick corrects it

- **Given** a tower's card open in the real town
- **When** he presses the business, then another
- **Then** his pick is stored with its day; card and scene change at once
- **And** it beats any lookup and survives weekend runs and uploads; "Use the looked-up one" ("Clear my pick" with none) removes it
- **And** a pick outside the twelve, for a company not held, signed out or in sample mode is refused; a failed save
  says "Not saved. Try again."
- Test level: API, e2e

### S323-AC6 (US1, US2): the card says it in words

- **Given** a tower's card in the real town, yard or courtyard
- **When** open
- **Then** it adds one button, "Consumer Staples", spoken "Consumer Staples, change business"; the panel shows "your pick" or "Yahoo Finance", and the day
- **And** unknown says "Business unknown"; one looked up over 400 days ago adds "old", a pick never; a failed read "Business not read"; the practice town has none
- **And** "How is this counted?" becomes "How counted?", so with a returns record and a current business no word is gained
- Test level: unit, e2e

### S323-AC7 (US1): nine scenes to start

- **Given** S319's courtyard
- **When** drawn
- **Then** beside each tower stands its business's scene. Energy: small windmill. Utilities: mill wheel, no water. Materials: ore
  cart, grey rocks. Industrials: anvil, large cog. Consumer Discretionary: cloth stall. Consumer Staples: grain, sacks. Health
  Care: shelf of jars. Financials: desk, scales. Diversified Fund: roofed well
- **And** Information Technology, Communication Services and Real Estate have none; unknown, old, waiting or failed is a small stone with "?"
- **And** the yard has none and fetches no scene file; if that file fails, towers stand plain with no invisible obstacle
- Test level: unit, e2e

### S323-AC8 (US3): a scene is no verdict

- **Given** two companies of one current business, other facts differing
- **When** drawn
- **Then** their scenes are the same, whole and unworn; nothing grows, breaks or moves
- **And** no scene has gold, coins, water, flag, bird, scaffold, mist or marker post; none is red or green
- **And** no screen counts, groups or sorts by business
- Test level: unit

### S323-AC9 (US3): the tower stays in sight

- **Given** 32 towers with every mark, each scene in turn at every place
- **When** the plan is checked
- **Then** each is solid, within its place's fixed patch: a 2 m square, sides north-south, at most 2 m high; all of it
  outside every 5.44 m returns square and nearer its tower than any other, its middle within 5 m of that tower's centre
- **And** seen from 1.6 m up, 5 m south of a door, it covers no part of any tower or its marks, and no patch holds that spot; S319-AC9 holds
- Test level: unit, headless 3D

### S323-AC10 (US1): budget

- **Given** S319-AC12's fullest courtyard with 32 scenes of all nine kinds
- **When** counted headless from every side
- **Then** scenes add at most 13,000 triangles, 4 draws and 0.15 MB in one file, and cast no shadow
- **And** all together, with S322, stay within S319-AC12's limits
- Test level: headless 3D, e2e

### S323-AC12 (US1, US2): Plain view, keys, reader, phone

- **Given** the Plain view, a keyboard, a screen reader, or a phone
- **When** he uses a business
- **Then** the Plain view has the card's button for each company; the result is read once
- **And** the panel meets S104-AC10
- Test level: unit, e2e

### S323-AC13 (US2): saved, deleted, brought back

- **Given** looked-up businesses and picks
- **When** S905's three acts are used
- **Then** a copy holds both, with source and day; delete removes them; bringing back restores them
- **And** an older copy still works, its businesses unknown; one with another name is refused whole
- Test level: unit, API

### S323-AC14 (US1): the registers say so

- **Given** the first change that asks for a business
- **When** register and data map are read
- **Then** Yahoo's rows add it: held companies' price symbols only; the data map lists both facts as private, kept until deleted
- Test level: look (constitution-auditor)

### S323-AC15 [manual] (US1, US2, US3): Faiz looks

- **Given** the deployed courtyard after a weekend run
- **When** he walks past his towers
- **Then** he can name most, none looks better, every tower reads as well, and two speed checks meet S319-AC14
- Who looks: Faiz

## States that are easy to forget

Empty: no scenes. Unknown, stale: AC6, AC7. Error: AC3, AC5, AC7. Return: AC5. Phone, reader: AC12.

## Constraints

- Rules 2, 5 to 9; ET-4, ET-7. No new library or vendor; only CC0 models.
- Yahoo is unofficial and unlicensed (D-045).
- After **S319**. The weekend run needs Railway setup.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No: nothing earned. Owner's-mind test: pass |
| **Data check.** | A looked-up business and his pick. Yahoo gets symbols it already sees |
| **Truth check.** | A fixed table or his pick, else unknown |
| **Name check.** | General words; no brand in the art |

**Game page fields:** Scene: walk past each business. Identity target: 2. Main task: 0 taps; correct it, 2.

## Out of scope

- Phone or land scenes.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-27 | Yahoo, his pick winning? | Recommended: yes | open: Faiz | AC1, AC5 |
| 2 | 2026-12-27 | Beside the tower, not in its place? | Recommended: beside | open: Faiz | AC7, AC9 |
| 3 | 2026-12-27 | Nine scenes, three businesses plain? | Recommended: yes | open: Faiz | AC7 |
| 4 | 2026-12-27 | Cards without a returns record gain two words, "old" one more: allow (player rule 20)? | Recommended: yes | open: Faiz | AC6 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-27 | First version | AC1 to AC10, AC12 to AC15 | spec PR |
