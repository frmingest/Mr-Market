// From Aladdin frontend/src/game3d/models3d.ts, cut to the practice yard's files (S303-T1, plan decisions 1 and 3;
// S314 adds the sixth, the people;
// S319 the courtyard's castle).
// The one place that names a model file. Each is a Vite `?url` import, so the build hashes it into dist/assets/ (served
// like the app's code) and ships only these files; publicDir stays off, so the licence texts never ship (S303-AC9).
import forestUrl from "../../../public/models/forest.glb?url";
import stallUrl from "../../../public/models/holding-stall.glb?url";
import horizonUrl from "../../../public/models/horizon.glb?url";
import keepUrl from "../../../public/models/keep.glb?url";
import peopleUrl from "../../../public/models/people.glb?url";
import heroUrl from "../../../public/models/Rogue_Hooded.glb?url";
import sceneryUrl from "../../../public/models/scenery.glb?url";

/** The model groups: the hero, the four still people (S314), the yard's dressing (horizon, plants, props, stall) and the
 * courtyard's castle and corner tower (S319, scenery only). */
export type ModelGroup = "hero" | "people" | "horizon" | "plants" | "props" | "stall" | "keep";

export interface ModelFile {
  /** The file's name in public/models/, as CREDITS.md lists it. */
  readonly file: string;
  /** What the browser fetches: a hashed path under /assets/ in a build. */
  readonly url: string;
  /** A character has a skin and clips (0.6 MB limit); a pack holds still pieces (0.9 MB limit), 3D standard rule 13. */
  readonly kind: "character" | "pack";
  /** The licence texts in public/models/ that cover the file. */
  readonly licences: readonly string[];
}

const HEXAGON = "LICENSE-KayKit-Medieval-Hexagon.txt";
const DUNGEON = "LICENSE-KayKit-Dungeon-Remastered.txt";

export const MODEL_FILES: Readonly<Record<ModelGroup, ModelFile>> = Object.freeze({
  hero: { file: "Rogue_Hooded.glb", url: heroUrl, kind: "character", licences: ["LICENSE-KayKit-Adventurers.txt"] },
  people: { file: "people.glb", url: peopleUrl, kind: "pack", licences: ["LICENSE-KayKit-Adventurers.txt"] },
  horizon: { file: "horizon.glb", url: horizonUrl, kind: "pack", licences: [HEXAGON] },
  plants: { file: "forest.glb", url: forestUrl, kind: "pack", licences: ["LICENSE-KayKit-Forest-Nature.txt"] },
  props: { file: "scenery.glb", url: sceneryUrl, kind: "pack", licences: [DUNGEON, HEXAGON] },
  keep: { file: "keep.glb", url: keepUrl, kind: "pack", licences: [HEXAGON] },
  stall: {
    file: "holding-stall.glb",
    url: stallUrl,
    kind: "pack",
    licences: [HEXAGON, DUNGEON, "LICENSE-KayKit-RPG-Tools-Bits.txt", "LICENSE-KayKit-Resource-Bits.txt"],
  },
});

/** The hero's weapons: separate meshes in the file, hidden so the hero carries none (S303-AC1). */
export const HERO_HIDE: readonly string[] = Object.freeze(["Knife_Offhand", "1H_Crossbow", "2H_Crossbow", "Knife", "Throwable"]);

/** The hero stands as tall as S301's capsule figure, so the collider and camera framing stay as they are. */
export const HERO_HEIGHT = 1.6;

/** A model group that can dress a place: every group but the hero and the people. */
export type DressingGroup = Exclude<ModelGroup, "hero" | "people">;

/** One piece of a place's dressing. Metres, +x east, +z south; `turn` is radians about the vertical. */
export interface DressingPiece {
  readonly group: DressingGroup;
  /** The top-level node in the group's file. */
  readonly node: string;
  readonly x: number;
  /** Height of the node's origin; below 0 sinks a hex tile's earth rim into the ground. */
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  /** Multiplies the node's own size: KayKit packs come in different units. */
  readonly scale: number;
  /** A box the figure cannot walk through, centred on the piece (S303 plan decision 9). */
  readonly solid?: { readonly w: number; readonly d: number };
}
