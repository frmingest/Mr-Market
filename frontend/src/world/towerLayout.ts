// Where each tower stands in a town (S302-AC11, plan decisions 1 and 5; S319 plan decision 3). Pure, no three. Metres.
// The town gives the places; order is the answer's order. Past the last place the rest are not placed: the caller
// shows how many more.
import type { Tall } from "../engine/camera/cameraClear";
import type { Box } from "../engine/move/mover";
import { boxOf, type Spot, type TowerSpots } from "../engine/place/townSpots";
import { towerRows, yardSpots } from "../places/practice-yard/plan";
import { type TowerFacts, type TowerLook, towerLook } from "./towerLooks";

/** The yard's rows, for what speaks of the yard. */
export const { perRow: PER_ROW, rows: ROWS, pitchX: PITCH_X, pitchZ: PITCH_Z, firstZ: FIRST_ROW_Z } = towerRows;
export const CAPACITY = PER_ROW * ROWS;
/** Square footprint: a known tower 1.6 m, one with an unknown 1.8 m (its scaffold and mist; S313-AC6). */
export const FOOTPRINT = 1.6;
export const FOG_FOOTPRINT = 1.8;

export interface PlacedTower extends TowerLook {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  /** Side of the square footprint, metres. */
  readonly side: number;
}

export interface TowerLayout {
  readonly placed: readonly PlacedTower[];
  /** Towers in the answer past the yard's 32: listed only in the Plain view (S302-AC11). */
  readonly overflow: number;
  /** Mover boxes, one per placed tower, so the figure walks around them. */
  readonly boxes: readonly Box[];
}

/** One company's tower standing at a spot. */
export function towerAt(t: TowerFacts, { x, z }: Spot, scale: TowerSpots["scale"] = 1): PlacedTower {
  const look = towerLook(t);
  return { ...look, id: t.id, name: t.name ?? t.id, x, z, side: (look.fog ? FOG_FOOTPRINT : FOOTPRINT) * scale };
}

export function towerLayout(towers: readonly TowerFacts[], at: TowerSpots = yardSpots.towers): TowerLayout {
  const placed = towers.slice(0, at.places.length).map((t, i) => towerAt(t, at.places[i]!, at.scale));
  const boxes = placed.map((p) => boxOf({ x: p.x, z: p.z, w: p.side, d: p.side }));
  return { placed, overflow: Math.max(0, towers.length - at.places.length), boxes };
}

/** The same towers in the coordinates of a group `scale` times as large (S319 plan decision 4): towers and every mark
 * draw inside it at the yard's own size, so each mark doubles untouched. In the yard, the list itself. */
export function inDrawScale(placed: readonly PlacedTower[], scale: TowerSpots["scale"]): readonly PlacedTower[] {
  return scale === 1 ? placed : placed.map((p) => ({ ...p, x: p.x / scale, z: p.z / scale, side: p.side / scale }));
}

/** The towers as the camera meets them (S310-AC13): footprint and drawn height, with a little for scaffold poles. */
export function towersTall(placed: readonly PlacedTower[], scale: TowerSpots["scale"]): readonly Tall[] {
  return placed.map((p) => ({ ...boxOf({ x: p.x, z: p.z, w: p.side, d: p.side }), h: (p.height + 0.2) * scale }));
}
