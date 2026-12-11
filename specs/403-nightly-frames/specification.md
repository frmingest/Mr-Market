# S403: One saved snapshot of every tower, each night

| | |
|---|---|
| Spec issue | #201 |
| Area | architecture |
| Roadmap sprint | Backlog, before S105's plan |
| Written by | main session, from S105, S401 and S501 |

## In plain words

Each night the game saves one snapshot of every tower: his mood, the wall, and the date of the wall's report. No prices or amounts. "What changed?" (S105) can then compare your last look with today. A missed night stays a gap, and a saved night is never changed.

## User stories

- **S403-US1.** As the owner, I want one snapshot a night, so that "What changed?" compares two real days.
- **S403-US2.** As the owner, I want a missed night left as a gap, so that nothing invented looks real.
- **S403-US3.** As the owner, I want no price stored, so that nothing scores a price move.
- **S403-US4.** As a reviewer, I want only the nightly job to write snapshots, so that visits store nothing.

## Words used here

- A **frame** is one night's snapshot: the day, the rule versions, and one entry per tower.
- A tower's **entry** holds six facts: mood, wall, statement date (the as-of of the statement the wall read), returns record (S505's tier), thesis flag (S104) and analysis date (a later analysis spec). Each is known (value, source, as-of, no reason) or fog (a reason), as in S401-AC7.
- The **frame day** is the UTC date when the job runs. It runs between 21:00 and 21:59 UTC, when that is also Oslo's date.

## Acceptance criteria

### S403-AC1 (US1): one frame from the world's own rules

- **Given** S401's test town stored as rows
- **When** the nightly job runs on day D
- **Then** one frame for D is stored, with frame version `frame_v1`, the rule versions, and one entry per tower. Each mood and wall value equals S401's world answer from the same stored facts, judged on D; Masked and Asleep stay fog
- Test level: integration

### S403-AC2 (US3): no price or amount in a frame

- **Given** a stored frame
- **When** its keys are read
- **Then** each entry holds exactly the six facts and the tower's id. No price, amount, worth range, size, quantity or currency appears; only fog keeps a reason line
- Test level: unit (shape test)

### S403-AC3 (US2): what is not measured yet is fog

- **Given** a frame built today
- **When** its returns record, thesis flag and analysis date are read
- **Then** each is fog with the reason "Not measured yet", until the spec that measures it (S505, S104, a later analysis spec) changes that. The statement date's value is the wall's as-of; a wall that is unsurveyed, not applicable or has no as-of gives a fog statement date
- Test level: unit

### S403-AC4 (US1, US2): once a night, never changed

- **Given** a frame stored for day D
- **When** the job runs again on D
- **Then** it stores nothing and the stored frame is unchanged, byte for byte. No code updates or deletes a frame
- Test level: integration; static check (no update or delete on the frame table)

### S403-AC5 (US2): a missed night stays a gap

- **Given** frames for D-2 and D, none for D-1
- **When** D-1 is asked for, and the job runs on D+1
- **Then** D-1 answers "No snapshot that night", never a neighbour's frame; the job stores only D+1
- Test level: API, integration

### S403-AC6 (US2): a failed night stores nothing

- **Given** a build that fails part way
- **When** the job runs
- **Then** no frame or part of one is stored; the job ends with a failure code and one plain log line
- Test level: integration

### S403-AC7 (US4): sample mode stores and reads no frame

- **Given** sample mode on (S402)
- **When** the job runs, or a frame is asked for
- **Then** the job stores nothing and says why in one log line. The read answers "No snapshots in sample mode" without reading any table
- Test level: integration, API

### S403-AC8 (US1): read one night

- **Given** a signed-in owner and stored frames
- **When** a day, or the newest frame, is asked for
- **Then** that frame is returned in the stored `frame_v1` shape; no frame at all answers "No snapshots yet"; a day that is not a date answers a plain error. Three queries or fewer, session check included
- Test level: API

### S403-AC9 (US4): closed when signed out

- **Given** no session
- **When** a frame is asked for
- **Then** 401 with no frame data, and S901's route walk lists the route as closed
- Test level: API

### S403-AC10 (US4): a visit stores nothing

- **Given** the world answer and the frame reads
- **When** each is requested
- **Then** no frame is written (S401-AC5's write watcher, extended to the frame table)
- Test level: API

### S403-AC11 (US1): the frame day

- **Given** runs at 21:00 UTC on 30 June and at 21:30 UTC on 30 December
- **When** the frame day is worked out
- **Then** it is 30 June and 30 December, and moods are judged on that day
- Test level: unit

### S403-AC12 (US4): logs hold no holdings

- **Given** any job run: stored, skipped, failed or sample mode
- **When** its logs are read
- **Then** they hold the day, tower count and outcome only (a failure names the error's type, no message): no name, ticker, mood or amount
- Test level: unit (log capture)

### S403-AC13 (US1): an empty town is a night too

- **Given** no positions
- **When** the job runs
- **Then** a frame with no entries is stored for that day
- Test level: unit

### S403-AC14 [manual] (US1): the first real night

- **Given** the job is set up on the live service
- **When** Faiz checks the job's log the next morning
- **Then** it shows one stored frame for the night before, with a tower count; the result is a line in `evidence.md`
- Who looks: Faiz at look-and-judge

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty | AC8 (no frames), AC13 (no towers) |
| Unknown data | AC3, AC5 |
| Error or offline | AC6 |
| First and return visit | AC8; the last look itself is S105's |
| Phone, reduced motion, screen reader | not applicable: no screen |

## Constraints

- Rules 1, 2, 8: the frame is a pure projection of S401's world answer; no second rule path.
- Rule 3: the `frame_v1` shape is frozen before its first frame is stored; a change is `frame_v2`.
- Until S505 and S104 measure their facts, S105 can see changes only in mood, wall and statement date; S105's plan decides how fog in both frames reads.
- Rule 9: frames of real holdings live only in the database; tests use the sample town.
- Rule 7: the job runs from the same image as a scheduled service; no new library or vendor.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: a quiet write; no price, alert or visit count. Owner's-mind test: pass |
| **Data check** | Stores a nightly frame (tiers, moods, dates); sends nothing; one new table, one scheduled service |
| **Truth check** | Yes: AC1 (same rules), AC3 and AC5 (fog and gaps stay) |
| **Name check** | None new |

## Out of scope

- The "What changed?" card, its answer, and where "your last look" is kept (S105).
- Thinning old frames (a later spec), the monthly mood ribbon (S106).
- The jobs runner with `job_runs` (architecture section 9) and every other job.

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-11 | When is "night"? | 21:00 UTC, retried 21:30; day is the UTC date | recommended, Claude; Faiz to confirm in spec PR | AC11 |
| 2 | 2026-12-11 | Store the price too? | No: business facts and mood only | recommended, Claude; Faiz to confirm in spec PR | AC2 |
| 3 | 2026-12-11 | How long are frames kept? | All of them for now; thinning is a later spec | recommended, Claude; Faiz to confirm in spec PR | out of scope |
| 4 | 2026-12-11 | Store unmeasured facts now as fog? | Yes: the shape stays fixed | recommended, Claude; Faiz to confirm in spec PR | AC3 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-11 | First version | Added AC1 to AC14 | the spec PR |
