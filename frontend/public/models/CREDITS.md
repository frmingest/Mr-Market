# Model credits

Every model here is **CC0 1.0 Universal** (public domain). Attribution is not required; it is given anyway. All
are by Kay Lousberg (KayKit). Only the files the game loads are kept here (S303); the registry is
`frontend/src/engine/assets/modelFiles.ts`, and a test fails on a file that is not in it. Files the old game used
and this game does not (more characters, town and holding packs) stayed behind in Aladdin and in git history.

| File | Asset | Source | Licence text | Fetched |
|---|---|---|---|---|
| `Rogue_Hooded.glb` | KayKit Character Pack: Adventurers 1.0, Rogue_Hooded | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 | `LICENSE-KayKit-Adventurers.txt` | 2026-10-31 |
| `people.glb` | KayKit Character Pack: Adventurers 1.0, the Barbarian, Rogue, Mage and Knight (the copies in Aladdin's `frontend/public/models/`) | https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0 | `LICENSE-KayKit-Adventurers.txt` | 2026-10-31 |
| `horizon.glb` | KayKit Medieval Hexagon Pack: 17 nature pieces (trees, tree clumps, rocks, hills, mountains) | https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack | `LICENSE-KayKit-Medieval-Hexagon.txt` | 2026-10-31 |
| `forest.glb` | KayKit Forest Nature Pack 1.0: 15 pieces (six trees, four bushes, two grass tufts, three rocks, the `Color1` variants) | https://kaylousberg.com/game-assets (pack dated 2025-04-29) | `LICENSE-KayKit-Forest-Nature.txt` | 2026-11-04 |
| `scenery.glb` | 16 props: `torch_mounted` and five banners from KayKit Dungeon Remastered; barrel, crates, sack, tent, weapon rack, wheelbarrow, bucket and two flags from KayKit Medieval Hexagon Pack | https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered and the Hexagon repo above | `LICENSE-KayKit-Dungeon-Remastered.txt`, `LICENSE-KayKit-Medieval-Hexagon.txt` | 2026-10-31 |
| `keep.glb` | KayKit Medieval Hexagon Pack: `building_castle_blue` and `building_tower_B_blue` (the copies in Aladdin's `frontend/public/models/keep.glb`) | https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack | `LICENSE-KayKit-Medieval-Hexagon.txt` | 2026-11-01 |
| `holding-stall.glb` | 19 market pieces from KayKit Medieval Hexagon, Dungeon Remastered, RPG Tools Bits (scales, keys, candle) and Resource Bits (cloth, bars, pallet) | the repos above; https://kaylousberg.itch.io/rpg-tools-bits and https://kaylousberg.itch.io/resource-bits | `LICENSE-KayKit-Medieval-Hexagon.txt`, `LICENSE-KayKit-Dungeon-Remastered.txt`, `LICENSE-KayKit-RPG-Tools-Bits.txt`, `LICENSE-KayKit-Resource-Bits.txt` | 2026-11-02 |

Each pack file (and `people.glb`) holds its pieces as top-level nodes named after the piece (`tree_1_a`, `barrel`, ...).

## What we changed

- `Rogue_Hooded.glb`: the original model with clips cut and resampled to shrink it from about 3.6 MB to about 0.5 MB
  (2026-10-31, Aladdin's `optimize-models.mjs`). It keeps eight clips: `Idle`, `Walking_A`, `Running_A`, `Cheer`,
  `Interact`, `Sit_Chair_Idle`, `Spellcasting`, `Use_Item`; the yard plays the first three. Float vertices, no
  quantization or mesh compression. **Retinted 2026-12-11 (S303-T1)** with `frontend/scripts/assets/retint-hero.mjs`:
  the green cloth is now slate blue (hue 210), so the colour audit passes (3D standard rules 14 and 20). Geometry,
  skin and clips unchanged.
- `people.glb` (2026-12-25, S314-T1, `frontend/scripts/assets/people/`): the four figures, each frozen on one frame of
  `Idle`, weapons left out, cut to at most 1,200 triangles each (the plan's second step: 1,900 passed the triangle
  cap), the texture's colours written into the vertices. Green cloth (Rogue) and red cloth (Knight) turned slate blue
  before that. No texture, skin or clip; plain float vertices. The nodes are `guard`, `scout`, `oracle` and `partner`.
- `keep.glb` (2026-12-27, S319-T5, `frontend/scripts/assets/pack-keep.mjs`): the courtyard's castle and corner tower.
  Every flag cut (five on the castle, one on the tower, each a pole and a pennant); the wall banners and the roof
  knobs stay. The texture's colours written into the vertices; no texture or UVs. Plain float vertices, no compression.
  The nodes are `keep` and `corner_tower`.
- The four pack files: pieces merged into one file each with Aladdin's pack scripts (plain float vertices, no
  compression, no animation); geometry and textures unchanged. Pieces whose picture reads red or green were left
  out. Banners and flags are blue, white or yellow only.

## Colour audit (2026-12-11, `frontend/scripts/assets/glb-colour-audit.mjs`)

Red 0 percent on every piece of all five files. Green over 8 percent only on trees, bushes, grass and tree-covered
hills (`horizon.glb`: `tree_*`, `trees_*`, `hills_A_trees`, `hills_C_trees`; `forest.glb`: `tree_*`, `bush_*`,
`grass_*`), which is the rule's allow-list (scenery, not a status colour). The hero: 0 percent red, 0 percent green.

`people.glb` (2026-12-25, the same script, which now reads vertex colours): red 0 percent and green 0 percent on all
four figures.

`keep.glb` (2026-12-27, the same script): red 0 percent and green 0 percent on `keep` and `corner_tower`.
