# people.glb, made by hand (S314)

Four KayKit Character Pack: Adventurers figures (CC0, Kay Lousberg), frozen in one pose, in one file:
guard (Barbarian), scout (Rogue), oracle (Mage), partner (Knight). Never run in a build.

You need the four source files (`Barbarian.glb`, `Rogue.glb`, `Mage.glb`, `Knight.glb`, from Aladdin's
`frontend/public/models/`), Python 3 with numpy and Pillow, Node 20, and `npm ci` done in `frontend/`
(`meshoptimizer` comes in with `@types/three`).

From `frontend/`, with `$SRC` the source folder and `$PARTS` an empty folder outside the repo:

    python3 scripts/assets/people/skin.py "$SRC" "$PARTS"
    node scripts/assets/people/pack.mjs "$PARTS" public/models/people.glb 1200

Then run the colour audit (`scripts/assets/glb-colour-audit.mjs`) and `npx vitest run src/engine/assets`.
`skin.py` turns green and red cloth slate blue before the colours go into the corners.
