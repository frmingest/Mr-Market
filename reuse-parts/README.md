# Reuse parts: Aladdin files waiting for their spec

These 101 Python files were copied from Aladdin by the starter kit's `bootstrap.sh`, at the same paths under
`backend/`. They import modules that Mr Market does not have yet (`app.models.holding`, `app.services.game`, and so
on), so they cannot run, and CI (ruff, mypy, pytest, migrations) would stay red with them in `backend/`.

So they wait here, at the same relative path (`reuse-parts/backend/app/...` was `backend/app/...`). CI ignores this folder.

When a spec needs one: `git mv` it back to `backend/`, add what it imports, make its tests pass, and keep its
first-line provenance comment. Delete this folder when it is empty.

Not in `backend/`: 44 files that already resolve on their own, plus the empty `__init__.py` files and a small
`app/models/__init__.py` written here.

## Frontend (S001-T1, D-052)

`reuse-parts/frontend/` holds the old frontend code at the same relative path as under `frontend/`: `src/` (78 files of 3D
code), `scripts/assets/` (7 asset scripts), `e2e/regression/`, `e2e/support/guard.ts`, `e2e/scene/example-scene.spec.ts`,
`e2e/journeys/taps.spec.ts` and the old `e2e/setup/stack.setup.ts` (copied, then rewritten in `frontend/`). They import
three, rapier, gltf-transform or a `support/api.ts` that does not exist, and `example-scene.spec.ts` names S001 criteria for
a made-up yard. CI ignores this folder. `taps.spec.ts` went back in S201-T4. Same way back: `git mv` the file, add what it imports, make its test pass.
`frontend/public/models/` stays where it is: Vite's `publicDir` is off until S301.
