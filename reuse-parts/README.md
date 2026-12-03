# Reuse parts: Aladdin files waiting for their spec

These 101 Python files were copied from Aladdin by the starter kit's `bootstrap.sh`, at the same paths under
`backend/`. They import modules that Mr Market does not have yet (`app.models.holding`, `app.services.game`, and so
on), so they cannot run, and CI (ruff, mypy, pytest, migrations) would stay red with them in `backend/`.

So they wait here, at the same relative path (`reuse-parts/backend/app/...` was `backend/app/...`). CI ignores this folder.

When a spec needs one: `git mv` it back to `backend/`, add what it imports, make its tests pass, and keep its
first-line provenance comment. Delete this folder when it is empty.

Not in `backend/`: 44 files that already resolve on their own, plus the empty `__init__.py` files and a small
`app/models/__init__.py` written here.
