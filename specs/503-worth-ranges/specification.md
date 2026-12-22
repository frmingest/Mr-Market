# S503: Worth ranges from filed yearly figures

| | |
|---|---|
| Spec issue | #350 |
| Area | economy |
| Roadmap sprint | Sprint 5 |
| Written by | main session |

## In plain words

The game works out a low, middle and high worth for each company from its yearly reports. Mr Market's price is compared with that range, so his mood on real towers means something. Too little data: no range, with a reason.

## User stories

- **S503-US1.** As the owner, I want a worth range from filed figures, so that his price can be compared.
- **S503-US2.** As the owner, I want no range from thin figures, so that no mood is made up.
- **S503-US3.** As the owner, I want worth to ignore his price, so that his mood never leaks in.

## Worth rule (v1)

Inputs: S407's statement lines and share splits. Settings live in one table, `worth_v1`: Aladdin's rules, except the hurdle rate (D-020) and rounding.

**Owner earnings** of a year: profit to ordinary shareholders, plus depreciation and amortisation, minus investment spending, lease payments and decommissioning payments. A tagged cash flow statement that prints neither of the last two counts as none paid.

**Most companies.** The latest five fiscal years, of which at least three have owner earnings, the newest among them.

1. Uneven years (any above twice the median, or below half of it): start from the median, growth 2.5%.
2. Else start from the newest year; growth is its yearly rate since the latest unbroken profitable run began, at most 10%.
3. Low, middle, high: that growth minus 3 points, as is, plus 3. Growth fades in even steps to 2.5% by year ten, then stays.
4. Discount every year at the hurdle rate, 10%. Divide by shares.

**Banks and insurers.** Average return on equity over up to five years (at least three), at most 20%; low and high are 2 points below and above. Worth is book value per share times (return minus 2.5%) over (10% minus 2.5%), never under zero.

**Shares.** The filed count at year end; else profit divided by basic earnings per share, only when rounding of that figure moves the count by 1% or less. Later splits multiply it. A savings bank's certificate holders get only their part: certificates times earnings per certificate, over profit, when that is 5% to 85%.

**Rounding.** Three significant digits (17.0, 1230): more would pretend.

## Acceptance criteria

Made-up examples (D-009). PIP: NOK, 10 million shares, 2021 to 2025.

### S503-AC1 (US1): steady earnings

- **Given** owner earnings of 10, 10.4, 10.8, 11.2 and 11.7 (NOK million)
- **When** the rule runs
- **Then** 15.0, 17.0, 19.2 NOK
- Checked by: unit

### S503-AC2 (US1): uneven, capped and falling

- **Given** three years: 10, 30, 12.1; then 10, 13, 16; then 12, 11, 10
- **When** the worth rule runs
- **Then** 14.6, 16.5, 18.7; then (growth held at 10%) 26.2, 29.6, 33.3; then 7.54, 8.57, 9.72
- Checked by: unit

### S503-AC3 (US1): a bank

- **Given** a bank with returns of 12% each year and book value 100 per share; then a savings bank whose certificates earn 40% of profit
- **When** the worth rule runs
- **Then** 100, 127, 153; then book value per certificate is 40% of equity over certificates
- Checked by: unit

### S503-AC4 (US2): no range, with a reason

- **Given** in turn: two usable years; the newest year lacks a needed line, or is a loss; a median of zero or less; two currencies; no share count; a bank's equity zero or below; a fund; no report
- **When** the worth rule runs
- **Then** no range; the reason names the case ("only 2 of 5 years have full figures"); the mood is Masked, "No worth guess yet"
- Checked by: unit, API

### S503-AC5 (US3): price never moves worth

- **Given** the same reports and two different prices
- **When** ranges are made and read
- **Then** stored ranges are identical; the rule takes no price
- Checked by: unit, integration

### S503-AC6 (US2): an unbelievable range is held back

- **Given** a middle worth of exactly 3 times the price, then above; exactly a third, then below
- **When** the world answer is read
- **Then** shown, held back, shown, held back. Held back: "worth guess is too far from the price to trust", mood Masked, "No worth guess yet"
- Checked by: unit, API

### S503-AC7 (US1): the weekend step

- **Given** S407's job has just run for PIP
- **When** the worth step runs; then again next weekend with no new report
- **Then** one row a company a run day: a range or the reason for none, dated that day, with rule version and report year end; old rows stay. A rerun that day adds nothing
- Checked by: integration

### S503-AC8 (US2): a range never outlives its reason

- **Given** PIP had a range; a new report shows a loss, or its report passes S407-AC13's age limit
- **When** the world answer is read after the next run
- **Then** no range: the newest row wins, even with only a reason
- Checked by: integration, API

### S503-AC9 (US2): what was not read is not confirmed

- **Given** Newsweb or the split source fails for PIP
- **When** the worth step runs
- **Then** no new row; the older range keeps its older date, and is Masked after S501's 180 days
- Checked by: integration

### S503-AC10 (US1): a report in another currency

- **Given** DEMO-1 is priced at 95 NOK; worth 8, 10, 12 USD; the USD rate is 10 NOK and at most 5 days old; then 6 days old
- **When** the world answer is read
- **Then** Glum (95 against 80, 100, 120 NOK, exactly); each amount shows its own currency; then Masked, "Price and worth are in different currencies"
- Checked by: API

### S503-AC11 (US1): rates for report currencies

- **Given** a company priced in NOK that reports in USD
- **When** the weekday price job (S405) runs
- **Then** one USD to NOK rate is stored
- Checked by: integration

### S503-AC12 (US1): a split after the report

- **Given** AC1 and a 2 for 1 split after the year end; then one before it
- **When** the worth step runs
- **Then** 7.52, 8.50, 9.60; then unchanged
- Checked by: unit, integration

### S503-AC13 (US3): words and logs

- **Given** every reason above; a run's logs
- **When** the banned-words check and log capture run
- **Then** no hit; logs hold counts and error types only
- Checked by: unit

### S503-AC14 [manual] (US1, US2): the first real moods

- **Given** the live app after S407-AC16 and a weekday price run
- **When** Faiz weighs three of his companies at the cart
- **Then** each shows a dated range, or a reason he understands; `evidence.md` gives counts, not names
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty, unknown | AC4 |
| Stale, error, offline | AC8, AC9 |
| First and return visit | AC7 |
| Phone, motion, screen reader | no new screen |

## Constraints

- Rules 1, 2, 3, 6, 8, 9; ET-1 to ET-10, ET-13, ET-15, ET-17, ET-18.
- S501's mood rule does not change. Needs S405, S407, S501.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No. Shown only at the cart; no alert, badge, timer or list by mood; nothing pays for a mood. Owner's-mind: fog when figures are thin |
| **Data check** | Stores derived ranges. Asks D-045's price source for splits of symbols it already sees |
| **Truth check** | Yes. Tested sums; gaps give a reason |
| **Name check** | No new names or art |

## Out of scope

- Your own written range (D-006, v1.1); what his price assumes; funds.
- A split between two runs: up to a week the range is per old share.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-22 | The hurdle rate? | Recommended: 10%, D-020's example | open: Faiz (spec PR) | worth rule |
| 2 | 2026-12-22 | S501 hides a range after 180 days; reports are yearly. What dates it? | Recommended: the last weekend the game checked for a newer report | open: Faiz (spec PR) | AC7 to AC9 |
| 3 | 2026-12-22 | Different currencies? | Compare in NOK, S405's rate and age limit | sources: economy handbook 4.2 | AC10, AC11 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-22 | First version | Added AC1 to AC14 | the spec PR |
