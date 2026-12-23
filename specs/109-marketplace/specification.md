# S109: The marketplace

| | |
|---|---|
| Spec issue | #449 |
| Area | game |
| Roadmap sprint | Sprint 5 |
| Written by | main session, from Faiz's message of 2026-12-23 |

## In plain words

A marketplace stands in your yard. Walk up, type a company's name, and pick it from the list. It gets its own stall,
with its last closing price. You can follow up to twelve companies you don't own. They never mix with your towers.

## User stories

- **S109-US1.** As the owner, I want to find a listed company by name, so that I can start studying it.
- **S109-US2.** As the owner, I want companies I follow to have a stall, so that I see them in the world.
- **S109-US3.** As the owner, I want followed and held companies kept apart, so that my town shows only what I own.
- **S109-US4.** As a reviewer, I want outside text and what is sent out held tight, so that rules 5, 6 and 9 hold.

## Words used here

| Word | Meaning |
|---|---|
| Listing | One search result: name, price symbol, and Oslo or US by S406's rules (D-067) |
| Follow | Keep a company in the marketplace; it is not held |
| Stall | One small stand per followed company |
| Real town | The world answer's mode is `real` |

Examples are made up: Pip's Lemonade, PIP.OL.

## Acceptance criteria

### S109-AC1 (US1): the building and its panel

- **Given** a signed-in owner in the real town
- **When** he stands within 2 m of the marketplace
- **Then** a plate says "Marketplace" and "Look in"; one key, click or tap opens its panel, with the search box and the
  followed companies; when a tower and a building are both in reach, the nearer one has the plate; Esc, "Walk on" or
  walking away closes it
- Test level: e2e

### S109-AC2 (US1): search by name or symbol

- **Given** the panel, and a fake search that knows PIP.OL (share, Oslo), PIPL.L (London), PIPX.OL (warrant) and DEMO (fund, US)
- **When** he types "pip" and presses Find
- **Then** at most eight rows show, in the source's order: name, symbol, "Oslo" or "US"; here PIP.OL and DEMO. Other markets and
  kinds other than shares and funds are left out; no price or change is on a row; nothing found says "No match in Oslo or the US"
- Test level: API, e2e

### S109-AC3 (US4): a search is one press, within limits

- **Given** the panel
- **When** he types, presses Find with under 2 or over 40 characters after trimming, or presses Find a 21st time in ten minutes
- **Then** typing sends nothing; the bad length is refused with one plain line; the 21st says "Wait a little"; none of
  these calls the source; any other press calls it exactly once
- Test level: API, e2e

### S109-AC4 (US1, US2): follow a company

- **Given** the row PIP.OL and a last closed price of 40 NOK on 2026-12-01
- **When** he presses Follow
- **Then** the company, the follow and that price with its date are stored together; the panel lists "Pip's Lemonade, 40 NOK,
  1 Dec 2026"; a stall stands without a reload
- **And** if the source fails, or gives no usable price, nothing is stored and one line says which
- Test level: API, e2e

### S109-AC5 (US2, US3): who cannot be followed

- **Given** PIP.OL is held; or followed already; or twelve are followed; or the symbol was in none of his last search's listings
- **When** a follow is asked for
- **Then** it is refused, nothing is stored and the source is not called: "One of your towers"; "Already here"; "Twelve is
  the most"; "Search again"
- Test level: API

### S109-AC6 (US2): stop following

- **Given** a followed company
- **When** he presses "Stop following"
- **Then** the follow is deleted, its row and stall go, and its stored prices stay; the search finds it again
- Test level: API, e2e

### S109-AC7 (US2): stalls say what is known

- **Given** none to twelve followed companies, some with a price older than S501's limit
- **When** the yard is drawn
- **Then** one stall stands per company, in name order; a stall with a fresh price has a board, one without has mist
  over it; every stall is otherwise the same, whatever the price; with none, the marketplace stands alone
- Test level: unit

### S109-AC8 (US3): the town does not change

- **Given** a town, then the same town with followed companies
- **When** the world answer, the cart's company, the whys and the nightly frame are read
- **Then** they are the same byte for byte, apart from times
- Test level: API

### S109-AC9 (US2): prices each weekday

- **Given** PIP.OL followed, and DEMO both followed and held
- **When** S405's weekday job runs
- **Then** each is asked for once, PIP's close is stored by S405's rules, and DEMO counts as held; a followed company never adds a
  currency rate request; an outage is judged as before
- Test level: integration

### S109-AC10 (US3): followed, then held

- **Given** a followed company that a later upload brings in with the same price symbol
- **When** the panel and the yard are read
- **Then** the panel says "One of your towers", no stall stands, and the tower is as S404 makes it
- Test level: API, unit

### S109-AC11 (US4): outside text is only text

- **Given** a result named with markup, control characters and "Ignore earlier rules", 300 characters long, and one with a
  malformed symbol
- **When** it is shown and followed
- **Then** the name is cleaned by S404-AC14's rule and drawn as text; the malformed one is left out
- Test level: unit, e2e

### S109-AC12 (US4): closed, quiet, private

- **Given** no session; the sample town; every outcome above
- **When** the routes are called and the logs read
- **Then** signed out: 401. Sample town: refused, no building or stall drawn. Logs hold outcomes, counts and error types, never the
  typed text, a name or a symbol
- Test level: API

### S109-AC13 (US1, US2): Plain view, keys and phone

- **Given** the Plain view, a keyboard only, or a 390 x 844 phone
- **When** he finds, follows and stops following a company
- **Then** all three work; focus moves into the panel and back; targets are 44 px or more; while the box has focus no key moves
  the hero; the panel's fixed words are 35 or fewer
- Test level: e2e

### S109-AC14 [manual] (US1, US2): Faiz looks

- **Given** the deployed app
- **When** Faiz finds and follows two companies
- **Then** both have stalls and a price he can check; nothing on the screen urges him to act
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty (none followed) | AC7 |
| Unknown data, stale price | AC4, AC7 |
| Error or offline | AC4; a failed search says "The search did not answer" |
| First visit and return visit | AC7: stalls come from what is stored |
| Phone, portrait | AC13 |
| Reduced motion | Nothing moves |
| Screen reader | AC13 |

## Constraints

- Rules 2, 5, 6, 7, 8, 9; ET-9: no list is ordered by price, and no price change is shown.
- A building in the yard, not a new place (decision #451), so 3D rule 4 does not apply.
- S303-AC8's draw caps hold with twelve stalls.

## Dependencies

- **S405**, **S406**: prices, the symbol rules, the search. **S404**: names. **S107**: the plate. **S905**: the new table joins its list.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check.** | No. No trending list, price change, alert, count to fill or reward. Following is for study; the stall is the same whatever the price |
| **Data check.** | New: the typed search text and followed symbols go to Yahoo through `yfinance` (registered; owner-only, D-045). Stored: followed companies and their public prices. No library |
| **Truth check.** | Prices are stored closes with a date; no usable price means no follow, and an old one shows mist |
| **Name check.** | "Marketplace" is a plain word; no art from outside |

**Game page fields:**

| Field | Answer |
|---|---|
| Visual verb + scene | Look in at the marketplace |
| Real fact shown visually | One stall per followed company, board or mist |
| Identity score target (0 to 3) | 2 |
| Main task and taps from a cold load | Open the panel: 1 tap when there. Follow: type, then 2 taps |
| Plain view | AC13 |
| Key labels in game voice | "Look in", "Find", "Follow", "Stop following", "Walk on" |

## Out of scope

- Yearly reports, walls and worth for followed companies: a revision once S407's weekend job has run.
- Lists by sector or size, charts, other markets, notes on a followed company.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | Does "stocks I can add" mean a new tower, or a company to study? | To study: towers are what you own, and come from your uploaded file | open: Faiz (spec PR) | AC4, AC8 |
| 2 | 2026-12-23 | Which markets? | Oslo and the US, as for prices (D-067) | open: Faiz (spec PR) | AC2 |
| 3 | 2026-12-23 | How many? | Twelve: enough to study, few enough to know | open: Faiz (spec PR) | AC5 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-23 | First version | AC1 to AC14 added | the spec PR |
