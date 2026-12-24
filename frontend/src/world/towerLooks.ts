// Word to look for one tower (S302-AC2; S313-AC1 to AC4, plan decision 1). Pure, no three.
// The browser judges nothing: the size and wall words come from the world answer. A word it does not know is
// unknown, with the answer's reason, never a guessed height or wall.
import type { ColourToken } from "../engine/look/gameTokens";

export const SIZE_HEIGHTS = { great: 6, medium: 4, small: 2.5, tiny: 1.5 } as const;
export type SizeWord = keyof typeof SIZE_HEIGHTS;

/** The one height of a tower whose size is unknown (S313-AC2): between small and medium, its top lost in mist. */
export const FOG_HEIGHT = 3;

export const WALL_LOOKS = {
  basalt: "wallBasalt",
  granite: "wallGranite",
  brick: "wallBrick",
  timber: "wallTimber",
  rotted: "wallRotted",
  not_applicable: "wallNotApplicable",
} as const satisfies Record<string, ColourToken>;
export type WallWord = keyof typeof WALL_LOOKS;
/** `wallUnsurveyed` is the look of a wall nobody has read yet: bare chalk behind a scaffold, never a wall word. */
export type TowerLookToken = (typeof WALL_LOOKS)[WallWord] | "wallUnsurveyed";

/** The two facts a look needs, as the world answer gives them. */
export interface TowerFacts {
  readonly id: string;
  /** The company's name, as the answer gives it; shown with a fog reason (S313-AC6). */
  readonly name?: string;
  readonly size: { readonly value: string | null; readonly reason?: string | null };
  readonly wall: { readonly value: string | null; readonly reason?: string | null };
}

export interface TowerLook {
  /** True while the size or the wall is unknown. */
  readonly fog: boolean;
  /** Each unknown is drawn on its own part (S313): mist round the top for the size, a scaffold for the wall. */
  readonly sizeKnown: boolean;
  readonly wallKnown: boolean;
  readonly look: TowerLookToken;
  readonly height: number;
  /** The answer's reason for the fog; null for a known tower. */
  readonly reason: string | null;
}

const isSize = (v: string | null): v is SizeWord => v !== null && Object.prototype.hasOwnProperty.call(SIZE_HEIGHTS, v);
const isWall = (v: string | null): v is WallWord => v !== null && Object.prototype.hasOwnProperty.call(WALL_LOOKS, v);

export function towerLook(t: TowerFacts): TowerLook {
  const size = t.size.value;
  const wall = t.wall.value;
  const sizeKnown = isSize(size);
  const wallKnown = isWall(wall);
  const reasons = [isSize(size) ? null : t.size.reason, isWall(wall) ? null : t.wall.reason].filter(
    (r): r is string => typeof r === "string" && r !== "",
  );
  return {
    fog: !sizeKnown || !wallKnown,
    sizeKnown,
    wallKnown,
    look: isWall(wall) ? WALL_LOOKS[wall] : "wallUnsurveyed",
    height: isSize(size) ? SIZE_HEIGHTS[size] : FOG_HEIGHT,
    reason: reasons.length ? reasons.join("; ") : null,
  };
}
