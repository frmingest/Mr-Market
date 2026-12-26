// The wall stone's rule (S103-AC4; S103 plan decisions 7 and 8). Pure, no three. The server judges the wall word; this
// only says what stone to draw. A word it does not know is a stone in haze: never a course, never a default wall.
// Parts are in metres in the stone's own frame: origin on the ground at its centre, +z toward the spawn.
import type { ColourToken } from "../../engine/look/gameTokens";
import { landPlan, type LandBox } from "../../places/holding-land/plan";
import { WALL_LOOKS, type WallWord } from "../towerLooks";
import { BAND, MERLON, merlons } from "../towerShape";

/** Strongest first, the server's order (a test holds the two together). */
export const WALL_ORDER = ["basalt", "granite", "brick", "timber", "rotted"] as const satisfies readonly WallWord[];

export type WallStone = { readonly kind: "ladder"; readonly rung: number } | { readonly kind: "bare" } | { readonly kind: "haze" };

export const STONE = { width: landPlan.stone.w, depth: landPlan.stone.d, height: 1.5 } as const;
/** How far the company's plank sticks out of the stone's east side, the side toward the path. */
export const PLANK_PROUD = 0.5;
const COURSE = STONE.height / WALL_ORDER.length;
const PLANK = { height: 0.14, depth: 0.5, inset: 0.2 } as const;
const CAP = 0.2;

export function wallStone(word: string | null | undefined): WallStone {
  if (word === "not_applicable") return { kind: "bare" };
  const rung = (WALL_ORDER as readonly unknown[]).indexOf(word);
  return rung < 0 ? { kind: "haze" } : { kind: "ladder", rung };
}

export interface StonePart {
  readonly id: string;
  readonly size: readonly [number, number, number];
  /** The part's centre. */
  readonly at: readonly [number, number, number];
  readonly colour: ColourToken;
  /** See-through: unknown. */
  readonly haze: boolean;
}

const part = (id: string, size: StonePart["size"], at: StonePart["at"], colour: ColourToken, haze = false): StonePart => ({ id, size, at, colour, haze });

const whole = (id: "bare" | "haze", colour: ColourToken): StonePart =>
  part(id, [STONE.width, STONE.height, STONE.depth], [0, STONE.height / 2, 0], colour, id === "haze");

export function stoneParts(stone: WallStone): readonly StonePart[] {
  if (stone.kind === "haze") return [whole("haze", "fog")];
  if (stone.kind === "bare") return [whole("bare", WALL_LOOKS.not_applicable)];
  const level = (rung: number) => STONE.height - COURSE * (rung + 0.5);
  const courses = WALL_ORDER.map((w, i) => part(`course-${w}`, [STONE.width, COURSE, STONE.depth], [0, level(i), 0], WALL_LOOKS[w]));
  // The tower's whole crown, its places drawn in to the stone's top.
  const reach = BAND.side / 2 - MERLON.side / 2;
  const crown = merlons("whole").map(([x, z], i) =>
    part(
      `merlon-${i}`,
      [CAP, CAP, CAP],
      [(x / reach) * ((STONE.width - CAP) / 2), STONE.height + CAP / 2, (z / reach) * ((STONE.depth - CAP) / 2)],
      WALL_LOOKS[WALL_ORDER[0]],
    ),
  );
  const long = PLANK.inset + PLANK_PROUD;
  const plank = part("plank", [long, PLANK.height, PLANK.depth], [STONE.width / 2 + PLANK_PROUD - long / 2, level(stone.rung), 0], "cartWood");
  return [...courses, ...crown, plank];
}

/** The ground the drawn stone covers past its own block, in the land's metres: the plank, where there is one. */
export function plankBoxes(stone: WallStone): readonly LandBox[] {
  const { x, z, w } = landPlan.stone;
  return stone.kind === "ladder" ? [{ x: x + w / 2 + PLANK_PROUD / 2, z, w: PLANK_PROUD, d: PLANK.depth }] : [];
}

/** The stone's batch is rebuilt when the company or its wall word changes (3D standard rule 22). */
export function stoneKey(towerId: string, word: string | null | undefined): string {
  return `${towerId}:${word ?? "unknown"}`;
}
