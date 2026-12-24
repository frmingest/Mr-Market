// Where each tower stands in the yard (S302-AC1, plan decisions 1 and 5). Pure, no three. Metres, yard axes.
// Rows of 8 on a 2.8 m pitch, from z = -17 southward every 2.8 m: four rows hold 32 and stay clear of the yard's
// north box. Order is the answer's order. Past 32 the rest are not placed: the caller shows how many more.
import type { Box } from "../engine/move/mover";
import { type TowerFacts, type TowerLook, towerLook } from "./towerLooks";

export const PER_ROW = 8;
export const ROWS = 4;
export const CAPACITY = PER_ROW * ROWS;
export const PITCH_X = 2.8;
export const PITCH_Z = 2.8;
export const FIRST_ROW_Z = -17;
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
  /** Towers in the answer past the yard's 32: listed only in the Plain view (S302-AC1). */
  readonly overflow: number;
  /** Mover boxes, one per placed tower, so the figure walks around them. */
  readonly boxes: readonly Box[];
}

export function towerLayout(towers: readonly TowerFacts[]): TowerLayout {
  const startX = -((PER_ROW - 1) * PITCH_X) / 2;
  const placed = towers.slice(0, CAPACITY).map((t, i): PlacedTower => {
    const look = towerLook(t);
    return {
      ...look,
      id: t.id,
      name: t.name ?? t.id,
      x: round(startX + (i % PER_ROW) * PITCH_X),
      z: FIRST_ROW_Z + Math.floor(i / PER_ROW) * PITCH_Z,
      side: look.fog ? FOG_FOOTPRINT : FOOTPRINT,
    };
  });
  const boxes = placed.map((p) => {
    const h = p.side / 2;
    return { minX: p.x - h, maxX: p.x + h, minZ: p.z - h, maxZ: p.z + h };
  });
  return { placed, overflow: Math.max(0, towers.length - CAPACITY), boxes };
}

/** Removes float noise such as -9.799999999 so positions read and compare cleanly. */
const round = (n: number): number => Math.round(n * 1000) / 1000;
