// Word to look for one tower (S302-AC2 to AC4, plan decisions 2 and 3). Pure, no three.
// The browser judges nothing: the size and wall words come from the world answer. A word it does not know is
// fog with the answer's reason, never a guessed height or wall.
import type { ColourToken } from "../engine/look/gameTokens";

export const SIZE_HEIGHTS = { great: 6, medium: 4, small: 2.5, tiny: 1.5 } as const;
export type SizeWord = keyof typeof SIZE_HEIGHTS;

/** Fixed fog height: between small and medium, so unknown never reads as a size (clarification 3). */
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
export type TowerLookToken = (typeof WALL_LOOKS)[WallWord] | "fog";

/** The two facts a look needs, as the world answer gives them. */
export interface TowerFacts {
  readonly id: string;
  /** The company's name, as the answer gives it; shown with a fog reason (S302-AC4). */
  readonly name?: string;
  readonly size: { readonly value: string | null; readonly reason?: string | null };
  readonly wall: { readonly value: string | null; readonly reason?: string | null };
}

export interface TowerLook {
  readonly fog: boolean;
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
  if (isSize(size) && isWall(wall)) {
    return { fog: false, look: WALL_LOOKS[wall], height: SIZE_HEIGHTS[size], reason: null };
  }
  const reasons = [isSize(size) ? null : t.size.reason, isWall(wall) ? null : t.wall.reason].filter(
    (r): r is string => typeof r === "string" && r !== "",
  );
  return { fog: true, look: "fog", height: FOG_HEIGHT, reason: reasons.length ? reasons.join("; ") : null };
}
