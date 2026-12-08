# S301 plan: An empty world to walk in, with its tiers and budgets

| | |
|---|---|
| Spec | `specs/301-scene-shell/specification.md`, rev 1 |
| Spec issue | #30 |

## In plain words

After you sign in, the root opens a flat practice yard with two boxes and a simple figure. You walk with
the arrow keys or a thumb stick. V opens the Plain view; P shows the draw counts.

We add the 3D library and its React bridge, both free (MIT): about 262 KB compressed, measured, against a
500 KB limit. We pin an older 3D version that suits our React bridge.

Phones get a lighter setting, and the game lowers its own sharpness when frames get slow. CI counts the
yard's drawing on every pull request.

The yard scores 0 of 3 on the identity ladder: a shell (clarification 4).

Biggest risk: phone frame rate, judged on your phone. Undo: revert task PRs.

## Decisions

| # | Decision | Options weighed | Why this one | Rule |
|---|---|---|---|---|
| 1 | Add `three` 0.180.0 and `@react-three/fiber` 8.18.0 (runtime), `@types/three` 0.180.0 (dev); exact pins. The licence report lists fiber 8's transitive packages too (`react-reconciler`, `scheduler`, `zustand`, `its-fine`, `react-use-measure`, `suspend-react`, `@babel/runtime`, `debounce`): expected MIT, verified when installing | three 0.187; fiber 9 | Fiber 9 needs React 19. three 0.184+ deprecates `Clock`, 0.182+ removes `PCFSoftShadowMap`; fiber 8 uses both, so console warnings | 7 |
| 2 | No drei, router or Rapier | drei monitor; react-router 7 | The quality step is our pure function (AC3), the outline one back-face mesh, two paths a pure `routeFor`. D-025 | 7 |
| 3 | Size: 268,652 bytes gzip -9, measured on a test scene (the app adds about 20 KB). `scripts/check_bundle_size.py` sums all `dist/assets/*.js` (stricter than the game page alone), gates at 500 KB and prints the number. The same PR retires the 80 kB `ci.yml` step; the PR states the measured number | Gate at 350 KB | Sprint 2 adds loaders; the printed number shows drift | 5 |
| 4 | Two hosts sit inside library error texts, never requested: `docs.pmnd.rs` (fiber), `github.com` (`react-use-measure`). To be accepted by Faiz: a Decision issue before the task PR. Each `allowed-hosts.txt` reason quotes the exact error text and is removed when an update drops it; both lines go in the library PR. Note: `scan_bundle.py` also lets `*.github.com` through | Patch the libraries | Upkeep for unfetched text; proposed decision row, like D-054 | 9 |
| 5 | The world shell is S901's `index.html` entry; the server sends `login.html` without a session, so the client has no login routing. `routeFor` maps `/` to the world and `/plain` to the Plain page; others draw `/`. The world is `React.lazy`, so the Plain page loads no 3D | Client login route | One service (S901 decision 2). Under the nginx option, the shell would ask `/api/auth/me` and route to login itself | 2, 9 |
| 6 | `window.__mm`, frozen, non-writable: `ready`, `place` (`"practice-yard"`), `stats(): {draws, triangles}` (last frame's `renderer.info`), `position(): {x, z}` (a fresh copy of the figure's spot, read-only), `activeLoops()`. Installed by a dynamic import inside `MODE !== "production"`. `seed` arrives with the first scatter (Sprint 2). No teleport. AC2's e2e proves walking by `position()` | Fixtures' `place(x,z,yaw)`; canvas pixels | AC8's five keys; pixels flake; standard rules 43 and 48 | 8 |
| 7 | Production test hooks: the bundle grep fails on `__mm` and on `mmFail`. `?mmFail=start` is read only inside the gated hook module | Runtime flag check | Nothing for tests ships | 9 |
| 8 | Developer view in every build: P toggles, `?debug` starts it. A canvas probe copies `renderer.info` and frame time into `engine/perf/frameStats.ts`; `hud/DevOverlay.tsx` reads it 4 times a second. Before the first frame and in the Plain view it shows "?", never 0: `frameStats` has an unknown case, tested. Labels in `data/words/shell.ts` | Dev builds only | AC12 live; hud imports no three; unknown stays unknown | 2, 8 |
| 9 | `budgets.json` gains `"blockAbove": 1.5` per place, the one named setting; 1.0 only with AC9's numbers. This changes rule 47's shape: S301-T4 edits `3d-world.md` rules 7 (no drei monitor) and 47; Faiz clicks (`.claude/`) | A constant elsewhere | One budget file | D-036 |
| 10 | The scene test adds `draws` and `triangles` annotations (`practice-yard desktop: 19 of 150 (headless count)`); e2e-report gains a `triangles` line, or S601's code if it moved first | A new job | The job parses this format | 10 |
| 11 | Words in `places/practice-yard/words.ts` and `data/words/shell.ts`, linted by `check_words.py`; a Vitest writes `words.snapshot.txt` | Strings in components | Standard rule 38 | 3, 6 |
| 12 | Phone only when `(pointer: coarse)`. Desktop: full dpr at most 2, one 1024 sun map; lower dpr 1.25; lowest no shadow map. Phone: full dpr 1.5, blob shadow; lower dpr 1.0. Off when `MODE === "e2e"`; a frame gap over 1 s (hidden tab) restarts both windows | drei monitor | Lower dpr cuts pixels 60 % | 8 |
| 13 | A failed start retries once in memory, then shows the Plain page | sessionStorage | Nothing stored | 2 |
| 14 | Heading and follow smoothing: pure, tested maths in `mover.ts` and `cameraFit.ts`. Nothing allocates inside `useFrame` | Inline in components | Rules 1 and 6 | 1, 8 |

## Data and API

None: no table, migration, browser storage or request.

## Frontend and 3D

Aladdin is unreachable here: every file is a rewrite. Pure `.ts` files have tests beside them; components
only draw; no file over 300 lines. Pure modules:
`app/route.ts`, `engine/tier/`, `engine/move/` (mover, input), `engine/camera/cameraFit.ts`,
`engine/perf/` (budgets, frameStats), `engine/start/startPolicy.ts`, `engine/motion/`,
`engine/look/gameTokens.ts`, `places/practice-yard/plan.ts`. Files per task: `tasks.md`.

**Draw calls, empty yard (estimate, not measured).**

| Piece | Desktop | Phone |
|---|---|---|
| Ground, four walls, two boxes | 7 | 7 |
| Figure (two meshes) and outline | 4 | 4 |
| Blob shadow / shadow pass | 0 / 8 | 1 / 0 |
| **Draws** against budget | **19** of 150 | **12** of 100 |
| Triangles against budget | about 2,500 of 200,000 | about 1,600 of 100,000 |

## Dependencies

- First: S901-T3 and T4 (login gate, page choice, `index.html`/`login.html` entries); S901-T8 (S001 renames, hello retired); S601-T8 (S601-AC11's signed-in demo stack).
- Library PR also: register "no change, sends nothing"; licence report; two allowed hosts.

## Test plan

| AC | Level | Test name (prefix `S301-ACn:`) |
|---|---|---|
| AC1 | e2e journeys, phone | "signed in, the root opens the yard in 0 taps @phone" |
| AC2 | e2e (hook position); Vitest | "an arrow key moves the hook's position"; "the stick moves it @phone"; "the dead zone holds"; "the camera keeps it in view at 390 x 844"; "heading and follow ease" |
| AC10 | Vitest | "corner slides"; "0.4 m wall at 11 m/s holds"; "0.5 s frame runs 3 steps" |
| AC3 | Vitest; e2e phone | "only a coarse pointer gives phone"; "settings follow rule 8"; "steps down and up"; "off in e2e"; "phone tier at 390 px @phone" |
| AC4 | Vitest | "every place has both tiers' limits and a Plain view; the Book is zeros" |
| AC5 | scene; Vitest | "desktop draws and triangles"; "phone at 390 px"; "above 1.5 times fails" |
| AC6 | pytest | `test_s301_ac6_bundle_over_500_kb_fails` |
| AC7 | no-webgl, journeys; Vitest | "WebGL off shows the Plain page"; "two failed starts"; "canvas name and live region"; "labels off"; "reduced motion, no audio"; "start policy"; "no CSP violation or console error under production headers" |
| AC11 | journeys, phone | "V opens the Plain view and returns"; "tap twice @phone" |
| AC8 | Vitest; e2e; bundle grep | "five keys, writes refused"; "e2e hook reports ready, stats and position"; grep for `__mm` and `mmFail` |
| AC12 | Vitest; e2e | "lines are draws, triangles, fps"; "unknown shows ?"; "P shows it"; "?debug @phone" |
| AC9 | manual | Faiz: real-GPU count within 5 %; one-hour phone check, in `evidence.md` |

The CSP test listens for `securitypolicyviolation` and console errors with S901-T4's policy (`default-src
'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'`). If the demo stack
does not serve S901's headers, the PR says "not run".

## Reviewers this plan needs

`constitution-auditor` (dependencies, purity, sizes); `player-checker` (frontend, budgets, access).
`economy-checker`: not needed. `ci.yml` and `eslint.config.js` edits need Faiz's click.

## Risks and open questions

- `--disable-webgl` may leave SwiftShader on; the no-webgl test then also stubs `getContext`. Not run here.
- A library that injects a `<style>` element breaks `style-src 'self'`; the CSP test catches it.
- Constitution section 3 still lists Rapier; the spec's "no new dependency" should read "none outside the stack".

Not in this plan: seed, scatter, textures, sound, place moves.
