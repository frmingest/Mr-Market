# S001 tasks: From the kit to a live "hello" page

Spec: `specs/001-bootstrap/specification.md`, rev 1. Plan: `specs/001-bootstrap/plan.md`.

## Tasks

One task is one branch and one PR against `main`, in this order. Each starts with its failing test. A box is ticked in
the task's own PR, and the line lists only criteria whose tests land in that PR, so the coverage check stays green.

- [ ] S001-T1 Make CI green and the page say hello (S001-AC3; pre-merge copies of S001-AC8, S001-AC16; touches the CI part of AC17, gitleaks and bundle scan, proved in S001-T2) · after: none · about 7 h, a deliberate exception (below) · world-builder
- [ ] S001-T2 Version address, Dockerfile without a key, Railway config (S001-AC9 unit, S001-AC17) · after: S001-T1 · 2.5 h · world-builder
- [ ] S001-T3 Read-only smoke after every merge (S001-AC8, S001-AC9, S001-AC10, S001-AC15, S001-AC16) · after: S001-T2 · 3 h · world-builder
- [ ] S001-T4 Gate tests and evidence (S001-AC1, S001-AC6, S001-AC7, S001-AC13, S001-AC14) · after: S001-T3 · 2 h · engine-builder

What each task holds:

- **S001-T1.** This task has to turn every CI job green; `main` is red today, and a red PR cannot merge. It is the hello
  PR named in AC3 and AC7.
  - Move the 3D code, the asset scripts and the kit's example tests to `reuse-parts/frontend/`.
  - Add the frontend: Vite 5, React 18, the hello page and its configs, with `publicDir: false`.
  - Rewrite `stack.setup.ts` and add `hello.spec.ts`.
  - Add the e2e backend guard on `backend/app/main.py` and `backend/alembic/versions/0000_baseline.py`.
  - Fill every FILL marker in `ci.yml` and `.pre-commit-config.yaml`.
  - Add `scripts/tests` to the default roots of `scripts/check_ac_coverage.py`, with no exemption. Change
    `scripts/tests/test_check_ac_coverage.py` to build its made-up IDs at run time (for example `f"S{n}-AC1"` from a
    variable), so no literal S003 or S004 ID remains. Add a unit test that proves `scripts/tests` is scanned.
    Without this, no test in `scripts/tests` counts, and every ticked task that relies on one fails.

  world-builder leads because most of the work is frontend and Playwright. The migration has no tables, and the CI
  edits are values.

  T1 is estimated at about 7 h, above the 1-4 h rule (constitution section 4), because main is red and no smaller PR
  can be green; Faiz is asked in the spec PR body; his merge accepts the exception.
  - Mechanical, about 1 hour: the parking moves and the FILL values.
  - Debugging risk, the other 6 hours: the new frontend and its lockfile, the Playwright rework, and the CI loop for
    e2e, dependencies and migrations. That loop can only run in CI, because this machine has no Postgres or Docker.

  If T1 passes 8 hours, stop and ask Faiz; do not stack a second PR on an unmerged branch.
- **S001-T2.**
  - Add the Vite version plugin and `src/version/commitVersion.ts` with its test.
  - Remove `VITE_API_BASE_URL` and `VITE_API_KEY` from `frontend/Dockerfile`, then add `ARG RAILWAY_GIT_COMMIT_SHA`
    and the nginx `location = /version`.
  - Add `frontend/railway.json`.

  Faiz creates the Railway service only after this merges.
- **S001-T3.** Rewrite `smoke.yml` (push to `main`, manual and daily runs, read-only) and `e2e/smoke/smoke.spec.ts`.
  Add `scripts/smoke_live.py` and its tests. world-builder leads because the smoke project lives in `frontend/`; the
  Python script uses the standard library only.
- **S001-T4.** Add `scripts/tests/test_s001_gate.py`, `scripts/pr_links.py` and its tests. Create `evidence.md`. Its lines are
  evidence by Faiz, not part of this task:
  - the AC2 line, when Faiz has named the kit run's test result;
  - the AC4 and AC5 lines, when Faiz has switched protection on (S003) and pasted the `gh api` output;
  - the AC11 and AC12 lines, at `/verify`. AC12 needs a deploy that passes AC8 and AC9.

  T4 can merge with any of these lines still missing. While the spec is not Done, the coverage script only warns.

## AC coverage

Tests in `scripts/tests` are methods of a `unittest.TestCase` class named `test_s001_acN_...`, because CI runs
`python3 -m unittest discover`. Vitest collects only `frontend/src/**`.

Each criterion is proved in exactly one place: one task, or evidence by Faiz for AC2, AC4, AC5, AC11 and AC12. "Also" names earlier parts that help.

| AC | Proved by | Level | Test file, or who looks and the evidence line | Also |
|---|---|---|---|---|
| S001-AC1 | S001-T4 | unit (CI "Specs and hygiene") | `scripts/tests/test_s001_gate.py` | |
| S001-AC2 [manual] | evidence by Faiz | manual | Faiz. `evidence.md`: "S001-AC2, date, Faiz: kit run was PR #2; its test result" | |
| S001-AC3 | S001-T1 | unit and CI | `scripts/tests/test_ci_config.py` | |
| S001-AC4 [manual] | evidence by Faiz, after S003 | manual | Faiz. `evidence.md`: "S001-AC4, date, Faiz: `gh api repos/frmingest/Mr-Market/branches/main/protection` output, PR required, admins included" | S003 switches it on |
| S001-AC5 [manual] | evidence by Faiz, after S003 | manual | Faiz. `evidence.md`: "S001-AC5, date, Faiz: same output, 'CI passed' is the required check" | S003 |
| S001-AC6 | S001-T4 | unit and CI "PR check" | `scripts/tests/test_s001_gate.py` | |
| S001-AC7 | S001-T4 | unit, plus the CI PR check on T1's PR | `scripts/tests/test_pr_links.py` | T1 is that PR |
| S001-AC8 | S001-T3 | e2e smoke | `frontend/e2e/smoke/smoke.spec.ts` | T1: `frontend/e2e/journeys/hello.spec.ts`, `frontend/src/App.test.tsx` |
| S001-AC9 | S001-T3 | e2e smoke | `frontend/e2e/smoke/smoke.spec.ts` | T2: `frontend/src/version/commitVersion.test.ts` |
| S001-AC10 | S001-T3 | unit contract | `scripts/tests/test_smoke_read_only.py` | |
| S001-AC11 [manual] | evidence by Faiz, at `/verify` after S001-T3 | manual, evidence added at /verify | Faiz. `evidence.md`: "S001-AC11, date, Faiz, phone model: saw hello, load time judged" | |
| S001-AC12 [manual] | evidence by Faiz, at `/verify` after S001-T3 | manual, evidence added at /verify | truth-checker in `/verify`. `evidence.md`: "S001-AC12, date, truth-checker: status words on the Spec issue match git and the smoke run" | |
| S001-AC13 | S001-T4 | unit, applied by spec-checker | `scripts/tests/test_pr_links.py` | T1's PR is checked |
| S001-AC14 | S001-T4 | unit, applied by spec-checker | `scripts/tests/test_pr_links.py` | T1's PR is checked |
| S001-AC15 | S001-T3 | unit and e2e smoke | `scripts/tests/test_smoke_live.py` | |
| S001-AC16 | S001-T3 | e2e smoke | `frontend/e2e/smoke/smoke.spec.ts` | T1: `frontend/e2e/journeys/hello.spec.ts` |
| S001-AC17 | S001-T2 | CI (gitleaks, bundle scan) and unit | `scripts/tests/test_ci_config.py` (Dockerfile takes no key argument) | T1: gitleaks job and `scan_bundle.py` green. The scan passes although the Dockerfile still has `VITE_API_KEY`: CI builds without the Dockerfile, and the hello code reads no `VITE_*` value |

The [manual] criteria (AC2, AC4, AC5, AC11, AC12) go on Sprint 0's look-and-judge list. `check_ac_coverage.py` counts a
[manual] criterion as covered when any line of `evidence.md` names its ID. A missing line is an error only once the
spec's Status is Done, and a warning while it is Implementing. A ticked task never fails on a manual criterion. So
`evidence.md` must hold the AC11 and AC12 lines before the spec is marked Done, not before.

## Found while building

None yet.
