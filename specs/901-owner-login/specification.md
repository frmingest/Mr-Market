# S901: Owner login, closed by default

| | |
|---|---|
| Spec issue | #29 |
| Area | compliance |
| Roadmap sprint | Sprint 1 |
| Written by | spec-writer, from the security officer's seed |

## In plain words

Only Faiz opens Mr Market, with a passphrase. Signed out, all but a short open list says no.

## User stories

- **S901-US1.** As the owner, I want to sign in with a passphrase, so that nobody else sees my holdings.
- **S901-US2.** As the owner, I want everything closed unless named open, so that a forgotten route never leaks.
- **S901-US3.** As the owner, I want guessing slowed and sessions that end, so that a lost phone is not a leak.
- **S901-US4.** As a reviewer, I want proof that no secret reaches the browser, so that a key in the bundle cannot return.

## Words used here

- **Production mode**: the live deploy's setting.
- **Sample mode**: S402's made-up data setting.
- **Test passphrase**: a made-up passphrase kept only as a CI secret.

## Acceptance criteria

### S901-AC1 (US1): sign in

- **Given** a configured passphrase and no session
- **When** the owner submits it, a wrong one and an empty one
- **Then** right: an HttpOnly, Secure, SameSite=Strict session cookie; the login page closes and the next world request gets data. Wrong or empty: "That did not work", same status, no hint, no cookie; both count toward AC5. Unreachable or failing server: the same line, no cookie. A double tap sends one request
- Checked by: API; e2e.

### S901-AC2 (US2): one session check, closed by default

- **Given** every route on the server's own list, docs pages included, real and sample mode
- **When** each, and unknown API and page addresses, are called with no cookie, an ended session and a made-up cookie
- **Then** API addresses and other non-page requests, unknown ones too, answer 401, never 304, with no holding, price or account data; other pages get the login screen (200, no data). Open list only: health; a readiness check answering only "ok" or "not ready"; version; login; the login page; static files. One shared session check guards the rest. An unlisted open route fails; adding one revises this spec
- Checked by: API route walk (S401-AC9 relies on it).

### S901-AC3 (US1): signed out, only the login screen

- **Given** no session, on a 390 x 844 phone
- **When** any page address opens
- **Then** the login screen, with no world, holding or price in the page or its responses; no sideways scrolling; the field is labelled, password managers can fill it, screen readers announce errors
- Checked by: e2e on the demo stack; live smoke at the root (S001-AC18).

### S901-AC4 (US2): refuse to start unprotected

- **Given** production mode on
- **When** the server starts with the passphrase hash or session secret missing, too short or a known placeholder (the plan sets the minimum), or the test passphrase or sample mode set
- **Then** it exits naming the setting, never its value
- Checked by: unit.

### S901-AC5 (US3): guessing is slowed

- **Given** 5 failures from one caller or 20 from all within 15 minutes (working answer, clarification 5)
- **When** another login arrives
- **Then** 429, even for the right passphrase, until the window passes; a success never resets the all-caller count. The screen shows the server's retry time, no countdown. In an all-caller lockout, recovery (AC11) is the way in. Limits are settings. Caller: client address per the host's trusted proxy (plan names it)
- Checked by: API with a fake clock.

### S901-AC6 (US3): sessions end

- **Given** a session signed out, 30 days past sign-in, or 7 days unused (working answer, clarification 2)
- **When** a request arrives with its cookie
- **Then** 401 and the login screen, even mid-use; signing in reopens the world, maybe not the same spot. Idle counts from last use; the cap from sign-in, never extended: 29d 23h 59m passes, 30d 1m fails; 6d 23h idle passes, 7d 1m idle fails. Within both, a return visit goes straight to the world. Sign-out deletes the server's session, not just the cookie. Limits are settings
- Checked by: API with a fake clock; e2e.

### S901-AC7 (US1): CI signs in like the owner

- **Given** the test passphrase (working answer, clarification 3)
- **When** it is submitted with production mode off
- **Then** it signs in only with sample mode on; otherwise it fails like a wrong passphrase. API tests make sessions in code, either mode; browser tests sign in with it. No setting skips login (working answer, clarification 4)
- Checked by: API, sample mode on and off (production on: AC4).

### S901-AC8 (US4): no secret in the bundle

- **Given** a production build of the game
- **When** CI runs the existing bundle scan, extended here
- **Then** no secret-shaped string, credential setting name, passphrase, test passphrase or credential build-time variable, and no outside host off the Compliance and Security Officer's reviewed list
- Checked by: CI (existing scan); unit test per new search.

### S901-AC9 (US4): one origin, safe headers

- **Given** the app as served
- **When** a browser opens it
- **Then** one origin, no other origin granted access; headers block scripts, styles and connections from other origins, plus nosniff and no-referrer; the plan sets exact values
- Checked by: API; e2e (another origin's call is refused).

### S901-AC10 (US1): nothing in clear

- **Given** the database, logs and error pages
- **When** a login succeeds or fails
- **Then** only a slow, salted passphrase hash, a hash per session token and keyed caller hashes are stored; no log line or error page holds the passphrase, a cookie value or the session secret
- Checked by: API, capturing logs and stored rows.

### S901-AC11 [manual] (US1): the owner gets back in

- **Given** a forgotten passphrase, on a test deployment
- **When** the owner follows the plan's recovery steps
- **Then** failure counts clear, the new passphrase signs in, the old one fails like a wrong one, and every older session gets 401
- Who looks: Faiz, once; he records the date and test address in this folder's evidence.

## States that are easy to forget

| State | Covered by |
|---|---|
| Empty, unknown data | No facts; retry time: AC5 |
| Error, offline, double submit | AC1 |
| First, return visit; session ends mid-use | AC1, AC6 |
| Phone, portrait; screen reader | AC3 |
| Reduced motion | Not applicable: no motion |

## Constraints

- Rule 9 and section 5; D-026. No outside login service: a new vendor (rule 7) seeing every visit.
- S401 needs the shared session check (S401-AC1, AC9); its bookkeeping is the only write a world read may cause (S401-AC5).
- The version address stays public (S001-AC9).
- S901's tasks renumber and update tests of retired S001-AC8 and AC15 to AC18 and AC19; S601's coverage check learns retired IDs.
- S402 revision: its sample-mode write refusal must except sign-in and sign-out.

## Checks every spec answers

| Check | Answer |
|---|---|
| **Nudge check** | No: no reward, count, streak or "welcome back". Owner's-mind test: pass |
| **Data check** | One passphrase hash; session rows (token hash, start, last use); failure rows (keyed caller hash, 24 h). Nothing sent; no vendor |
| **Truth check** | No facts; retry time from the server |
| **Name check** | None |

## Out of scope

- More users, roles, email reset, social login, two-factor, passkeys.
- Rate limits beyond login (export and delete: S905).

## Clarifications log

| # | Date | Question | Answer | Answered by | Changed |
|---|---|---|---|---|---|
| 1 | 2026-12-06 | Passphrase or passkey first? | Passphrase, HttpOnly cookie | D-026 | AC1 |
| 2 | 2026-12-06 | Session length? | 30 days cap, 7 days idle | open: Faiz confirms at spec PR | AC6 |
| 3 | 2026-12-06 | How do CI and the demo stack sign in? | Browser stack: test passphrase, sample mode; API tests: sessions in code | open: Faiz confirms at spec PR | AC4, AC7, AC8 |
| 4 | 2026-12-06 | A login bypass switch? | None | open: Faiz confirms at spec PR | AC7 |
| 5 | 2026-12-06 | Spec-checker rounds 1-2 gaps? | In the criteria | Faiz, chat: "global limit is fine"; rest open | AC1-3, AC5, AC6, AC8, AC11 |
| 6 | 2026-12-06 | S001-AC8 bars a login root | S001 rev 2: AC8, AC15 retired; AC18, AC19 | open: Faiz confirms at spec PR | S001 |

## Revisions

| Rev | Date | What changed | ACs retired / added | PR |
|---|---|---|---|---|
| 1 | 2026-12-06 | First version; carries S001 rev 2 | AC1 to AC11 | the spec PR |
