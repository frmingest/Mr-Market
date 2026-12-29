# S301 tasks: An empty world to walk in, with its tiers and budgets

Spec: `specs/301-scene-shell/specification.md`, rev 1. Plan: `specs/301-scene-shell/plan.md`.

Waits from other specs: S901-T3 and T4 (login gate, page choice, `index.html` and `login.html` entries) and
S901-T8 (S001 renames, hello retired) before T6; S601-T8 (S601-AC11's signed-in demo stack) before any e2e
task (T6 to T10). Faiz's click: T1 and T9 edit `ci.yml`; T4 edits `eslint.config.js` and `.claude/standards/3d-world.md`. T1 also waits on a Decision issue
for the two allowed hosts. Each task writes its failing tests first, named `S301-ACn: ...`.

## Tasks

- [x] S301-T1 Add the 3D library and raise the script budget to 500 KB (S301-AC6, S301-AC8 grep) · after: Decision issue on allowed hosts · 3 h · #N
  - Exact pins (plan decision 1); register "no change, sends nothing"; licence report with fiber 8's transitive packages, checked MIT on install.
  - `allowed-hosts.txt`: `docs.pmnd.rs` and `github.com`, each reason quoting the library's exact error text.
  - New `scripts/check_bundle_size.py` sums all `dist/assets/*.js`; pytest first; retire the 80 kB step; measured number in the PR.
  - Bundle grep fails on `mmFail` as well as `__mm`.
- [x] S301-T2 Pick the tier and step quality down and up (S301-AC3, now S312-AC3 and S312-AC4) · after: none · 3 h · #46
  - `engine/tier/tier.ts`, `quality.ts`: `chooseTier`, `tierSettings`, `qualityStep(state, frameMs, nowMs)`; off in e2e. `engine/look/gameTokens.ts` with its hex grep test.
- [x] S301-T3 The mover, input and camera follow (S301-AC10, S301-AC2 unit) · after: none · 4 h · #47
  - `engine/move/mover.ts`: 0.35 m circle against XZ boxes, 1/60 s steps, at most 3 a frame, rest dropped; heading smoothing here.
  - `input.ts`: keys and stick vector, 12 % dead zone. `engine/camera/cameraFit.ts`: offset by aspect, follow smoothing. Vector maths writes into passed objects, so `useFrame` allocates nothing.
- [x] S301-T4 Budget file, place registry and the yard's plan (S301-AC4) · after: none · 3 h · #N
  - `budgets.json` per standard rule 47 plus `"blockAbove": 1.5`; the Book is zeros, unregistered. `engine/perf/budgets.ts` with `budgetVerdict(count, limit, blockAbove)`.
  - `places/registry.ts`, `places/practice-yard/plan.ts` (colliders as data), `words.ts`, `data/words/shell.ts`, words snapshot.
  - `eslint.config.js` folder boundaries and `src/structure.test.ts` line counts (Faiz's click).
  - `.claude/standards/3d-world.md`: rule 7 drops the drei monitor (our `qualityStep`); rule 47's shape gains `blockAbove` (Faiz clicks).
- [x] S301-T5 Test hook, frame stats and start policy (S301-AC8, S301-AC12 unit, S301-AC7 unit) · after: T4 · 3 h · #N
  - `engine/testHook/`: frozen `ready`, `place`, `stats(): {draws, triangles}`, `position(): {x, z}` (read-only copy), `activeLoops()`; dynamic import under `MODE !== "production"`; `?mmFail` read only here.
  - `engine/perf/frameStats.ts`: unknown before the first frame, tested. `engine/start/startPolicy.ts`: world, retry once, plain. `engine/motion/`: reduced motion and loop count.
- [x] S301-T6 The root opens the yard and arrow keys walk (S301-AC1, S301-AC2 desktop) · after: T1, T2, T3, T4, T5, S901-T3, S901-T4, S901-T8, S601-T8 · 4 h · #50
  - First test: `S301-AC1: signed in, the root opens the yard in 0 taps`; then `S301-AC2: an arrow key moves the hook's position`.
  - `app/route.ts` `routeFor` (`/` world, `/plain`, others `/`); lazy world in `App.tsx`; no login routing.
  - `world/WorldPage.tsx` (300 lines at most), `YardScene`, `Figure` with back-face outline, `CameraRig`, `PerfProbe`.
  - A pure adapter (in `world/`, with a unit test) turns the yard plan's `{x, z, w, d}` boxes into the mover's `{minX, maxX, minZ, maxZ}` and adds four perimeter wall boxes from `size` and `wall.thickness`; a test walks the figure into each wall and it stays inside.
- [x] S301-T7 Thumb stick and the phone tier on a phone (S301-AC2 phone, S301-AC3 e2e, now S312-AC3) · after: T6 · 3 h · #51
  - First test: `S301-AC2: the stick moves the hook's position @phone`.
  - `hud/TouchStick.tsx`, 44 px; `data-tier` on the canvas; blob shadow; e2e at 390 x 844.
- [x] S301-T8 Plain page, Plain view and access (S301-AC7, S301-AC11) · after: T6 · 4 h · #52
  - `plain/PlainPage.tsx`, `YardPlain.tsx`, `hud/PlainViewButton.tsx` (V and tap, one control in both views).
  - Canvas name, polite live region, `WorldLabel` with `?labels=off`, reduced motion, no `AudioContext`; no-webgl run (stub `getContext` if SwiftShader stays on); `?mmFail=start` twice.
  - CSP test: zero `securitypolicyviolation` events and console errors under S901-T4's headers; "not run" in the PR if the stack lacks them.
- [x] S301-T9 CI counts the yard's draws and triangles (S301-AC5) · after: T6, T7 · 3 h · #53
  - First test: `S301-AC5: practice-yard desktop draws and triangles` (scene test, fails above `blockAbove`).
  - Scene test annotations (`practice-yard desktop: 19 of 150 (headless count)`), phone at 390 px, fails above `blockAbove`; e2e-report `triangles` line (Faiz's click if in `ci.yml`).
- [x] S301-T10 Developer view on P and `?debug` (S301-AC12) · after: T5, T6 · 2 h · #54
  - `hud/DevOverlay.tsx` reads `frameStats` 4 times a second; shows "?" before the first frame and in the Plain view; labels from `data/words/shell.ts`.
- [ ] S301-T11 Real-device numbers in evidence (S301-AC9) · after: T9, T10, deploy · 1 h · #N
  - Faiz's GPU count against headless (within 5 %) and the one-hour phone check go in `evidence.md`.

## AC coverage

| AC | Tasks | Test level |
|---|---|---|
| S301-AC13 | T6 | e2e |
| S301-AC2 | T3, T6, T7 | unit, e2e (position from the hook) |
| S301-AC4 | T4 | unit |
| S301-AC5 | T9 | headless 3D, unit |
| S301-AC6 | T1 | CI size gate, pytest |
| S301-AC14 | T5, T8 | unit, e2e (no-WebGL included) |
| S301-AC8 | T1, T5 | unit, e2e, bundle grep |
| S301-AC9 | T11 | manual |
| S301-AC10 | T3 | unit |
| S301-AC15 | T8 | e2e |
| S301-AC12 | T5, T10 | unit, e2e |

## Found while building

- #N: ...
