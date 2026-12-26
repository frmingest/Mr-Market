# S109: The marketplace

| | |
|---|---|
| Spec issue | #449 |
| Area | game |
| Roadmap sprint | None yet |
| Written by | main session |

## In plain words

Find and follow a company. It gets a stall with its last closing price. Up to twelve, beside your towers.

## User stories

- **S109-US1.** As the owner, I want to find a listed company to study.
- **S109-US2.** As the owner, I want a stall per followed company.
- **S109-US3.** As the owner, I want them apart from my holdings, so that my town shows only what I own.
- **S109-US4.** As a reviewer, I want outside text and sent data held tight.

## Acceptance criteria

Listing: a search result with name, symbol, and Oslo or US by S406's rules (D-067). Follow: keep a company, not held.
Real town: the world answer's mode is `real`.

### S109-AC1 (US1): the building and its panel

- **Given** a signed-in owner in the real town
- **When** he stands within 2 m of the marketplace
- **Then** a plate says "Marketplace" and "Look in (K)", on a phone "Look in" (the nearest has it); K, a click or a tap opens the panel; Esc, "Walk on" or
  walking away closes it
- Test level: e2e

### S109-AC2 (US1): search by name or symbol

- **Given** the panel, and a fake search that knows PIP.OL (share, Oslo), PIPL.L (London), PIPX.OL (warrant) and DEMO (fund, US)
- **When** he types "pip" and presses Find
- **Then** at most eight rows show, in the source's order: name, symbol, "Oslo" or "US"; here PIP.OL and DEMO. Only shares and funds in Oslo or the US show, without price; nothing found says "No match in Oslo or the US"
- Test level: API, e2e

### S109-AC3 (US4): one press, within limits

- **Given** the panel
- **When** he types, presses Find with under 2 or over 40 trimmed characters, or a 21st time in ten minutes
- **Then** typing sends nothing; a bad length gets one plain line; the 21st says "Wait a little"; none of
  these calls the source, any other press does once
- Test level: API, e2e

### S109-AC4 (US1, US2): follow a company

- **Given** the row PIP.OL and a last closed price of 40 NOK on 2026-12-01
- **When** he presses Follow
- **Then** the company, the follow and that price with its date are stored together; the panel lists "Pip's Lemonade, 40.00 NOK,
  1 Dec 2026"; a stall stands without a reload
- **And** if the source fails or gives no usable price, nothing is stored and one line says which
- Test level: API, e2e

### S109-AC5 (US2, US3): who cannot be followed

- **Given** PIP.OL is held (known by its symbol); or followed already; or twelve are followed; or the symbol was in none of his last search's listings
- **When** a follow is asked for
- **Then** it is refused, nothing is stored and the source is not called: "One of your towers"; "Already here"; "Twelve is
  the most"; "Search again"
- Test level: API

### S109-AC6 (US2): stop following

- **Given** a followed company
- **When** he presses "Stop following"
- **Then** the follow, its row and stall go; its stored prices stay
- Test level: API, e2e

### S109-AC7 (US2): stalls say what is known

- **Given** none to twelve followed companies, some with a price older than S501's limit
- **When** the yard is drawn
- **Then** one stall stands per company, in name order; with a fresh price it has a board, without one mist;
  otherwise all are the same; with none, the marketplace stands alone; with no answer, mist and no stalls
- **And** S303-AC8's caps hold with 32 mixed towers
- Test level: unit, headless 3D

### S109-AC8 (US3): the town does not change

- **Given** a town with and without followed companies
- **When** the world answer, the whys and the nightly frame are read
- **Then** they are the same, apart from times
- Test level: API

### S109-AC9 (US2): prices each weekday

- **Given** PIP.OL followed, and DEMO both followed and held
- **When** S405's weekday job runs
- **Then** each is asked for once, PIP's close is stored by S405's rules, DEMO counts as held; a follow never adds a
  currency request
- Test level: integration

### S109-AC10 (US3): followed, then held

- **Given** a followed company that a later upload brings in with the same price symbol
- **When** the panel and the yard are read
- **Then** its row says "One of your towers"; no stall stands
- Test level: API, unit

### S109-AC11 (US4): outside text is only text

- **Given** a 300-character name with markup and control characters, and a malformed symbol
- **When** it is shown and followed
- **Then** the name is cleaned by S404-AC14's rule and drawn as text; the symbol is left out
- Test level: unit, e2e

### S109-AC12 (US4): closed, quiet, private

- **Given** no session; the sample town; every outcome above
- **When** the routes are called and the logs read
- **Then** signed out: 401. Sample town: refused, no building or stall drawn. Logs hold outcomes, counts and error types, never the
  typed text, a name or a symbol
- Test level: API, e2e

### S109-AC13 (US1, US2): Plain view, keys and phone

- **Given** the Plain view, a keyboard only, or a 390 x 844 phone
- **When** he finds, follows and stops following a company
- **Then** all three work; focus moves in and back; targets are 44 px or more; typing never moves the hero; 35 fixed words or fewer
- Test level: e2e

### S109-AC15 (US4): follows have a limit

- **Given** twenty follows sent out in ten minutes
- **When** he presses Follow
- **Then** "Wait a little"; nothing is sent
- Test level: API

### S109-AC16 (US1, US2): it looks like the yard

- **Given** the marketplace or library, open
- **When** he looks
- **Then** the marketplace has its hall's striped cloth and a card per stall: price board, or mist; with none, an empty stall. The library has a shelf of books
- **And** every screen shares the yard's colours; ink reads at 4.5:1 or more; no colour means good or bad
- Test level: unit, e2e

### S109-AC14 [manual] (US1, US2): Faiz looks

- **Given** the deployed app
- **When** Faiz finds and follows two companies
- **Then** both have stalls and a price he can check; nothing urges him to act
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty, unknown, stale, first and return visit | AC4, AC7 |
| Error or offline | AC4; "The search did not answer" |
| Phone, screen reader | AC13 |
| Reduced motion | Nothing moves |

## Constraints

- Rules 2, 5 to 9; ET-9: no order by price, no price change shown.
- A building, not a place (D-072).

## Dependencies

- **S405** (retires S405-AC9), **S406**, **S404**: prices, search, names. **S107**: plate. **S905**: tables.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No trending list, price change, alert or reward |
| **Data check.** | New: typed text and symbols go to Yahoo (D-045). Stored: follows, public prices |
| **Truth check.** | Prices are dated stored closes |
| **Name check.** | A plain word; no outside art |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Look in |
| Real fact shown visually | One stall per followed company |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Open: 1 tap. Follow: type, 2 taps |
| Plain view | AC13 |
| Key labels in game voice | "Look in", "Find", "Follow", "Stop following", "Walk on" |

## Out of scope

- Reports, walls and charts for them; other markets.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | New tower, or study? | Study: towers are what you own | open: Faiz (spec PR) | AC4, AC8 |
| 2 | 2026-12-23 | Which markets? | Oslo and US (D-067) | open: Faiz (spec PR) | AC2 |
| 3 | 2026-12-23 | How many? | Twelve | open: Faiz (spec PR) | AC5 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-23 | First version | AC1 to AC14 added | the spec PR |
| 2 | 2026-12-23 | Limits | AC15 added | S109-T2's |
| 3 | 2026-12-26 | Faiz: opens as a white screen | AC16 added | the bug's |
