// Turns the yard plan's {x, z, w, d} boxes into the mover's {minX, maxX, minZ, maxZ} boxes and adds the four
// perimeter walls (S301-AC2, S301-AC10). Pure, no three. The walls sit just outside the walkable square, and the
// north and south ones run the full width including the wall thickness, so the corners are closed.
import type { Box } from "../engine/move/mover";

export interface PlanBox {
  readonly x: number; // centre
  readonly z: number;
  readonly w: number; // size along x
  readonly d: number; // size along z
}
export interface YardShape {
  readonly size: number;
  readonly wall: { readonly thickness: number };
  readonly colliders: readonly PlanBox[];
}

const finite = (n: number): boolean => Number.isFinite(n);

/** Throws on an unknown size, thickness or box: a yard with no walls must never be built from a bad plan. */
export function yardBoxes(plan: YardShape): Box[] {
  const { size, wall, colliders } = plan;
  if (!finite(size) || size <= 0) throw new Error(`yard size must be above 0, got ${size}`);
  if (!finite(wall.thickness) || wall.thickness <= 0) throw new Error(`wall thickness must be above 0, got ${wall.thickness}`);
  const boxes: Box[] = colliders.map((c, i) => {
    if (![c.x, c.z, c.w, c.d].every(finite) || c.w <= 0 || c.d <= 0) throw new Error(`collider ${i} is not a real box`);
    return { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 };
  });
  const h = size / 2;
  const o = h + wall.thickness;
  boxes.push(
    { minX: -o, maxX: o, minZ: -o, maxZ: -h }, // north
    { minX: -o, maxX: o, minZ: h, maxZ: o }, // south
    { minX: -o, maxX: -h, minZ: -o, maxZ: o }, // west
    { minX: h, maxX: o, minZ: -o, maxZ: o }, // east
  );
  return boxes;
}
