// Knock on a tower (S107, plan decisions 1, 2 and 8). Pure, no React, no three.
// The plate's tower is S302's nearest tower; the card is written from the world answer's own tower, looked up by id.
// The browser judges nothing: a word it does not know is "unknown" with the answer's reason (rule 2).
import { knockWords } from "../data/words/knock";
import { shellWords } from "../data/words/shell";
import { nearestTower } from "./nearestTower";
import { SIZE_HEIGHTS, WALL_LOOKS, type TowerFacts } from "./towerLooks";
import type { PlacedTower } from "./towerLayout";
import type { KnockCard } from "../hud/knockPlateLogic";

export type { KnockCard };

const has = (o: object, k: string | null | undefined): k is string =>
  typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);
const reasonOf = (r: string | null | undefined): string => (typeof r === "string" && r !== "" ? r : knockWords.noReason);

/** The tower the plate names: S302's nearest within its 2 m reach, ties to the answer's order, or null. */
export function knockTarget(pos: { readonly x: number; readonly z: number } | null, placed: readonly PlacedTower[]): PlacedTower | null {
  return pos ? nearestTower(pos, placed) : null;
}

/** The answer's tower with this id, or null when the answer has none (then there is no card). */
export function towerById<T extends { readonly id: string }>(towers: readonly T[], id: string | null): T | null {
  if (id === null) return null;
  return towers.find((t) => t.id === id) ?? null;
}

/** The card's lines for one tower of the answer. `onCart`: it is the tower on Mr Market's cart today. */
export function knockCard(t: TowerFacts, onCart: boolean): KnockCard {
  const wall = t.wall.value;
  const size = t.size.value;
  const walls = has(WALL_LOOKS, wall) ? knockWords.walls[wall as keyof typeof knockWords.walls] : knockWords.wallsUnknown;
  const sized = has(SIZE_HEIGHTS, size) ? knockWords.sizes[size as keyof typeof knockWords.sizes] : knockWords.sizeUnknown;
  // A missing name reads as the Plain view reads it (S107-AC3, AC8).
  const title = t.name !== undefined && t.name !== "" ? t.name : shellWords.townUnknown;
  return {
    id: t.id,
    title,
    walls: { head: walls, reason: reasonOf(t.wall.reason) },
    size: { head: sized, reason: reasonOf(t.size.reason) },
    cart: onCart ? knockWords.cart : null,
  };
}
