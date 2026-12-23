// S303-AC4: plants and props inside the wall stay low, clear of S302's tower rows, the spawn and S301's boxes, and the
// wide ones are solid. Here in world/ because the tower layout lives here (places/ may not import world/).
import { describe, expect, it } from "vitest";
import { glbJson, glbNodeBox } from "../engine/assets/glbJson";
import { MODEL_FILES } from "../engine/assets/modelFiles";
import { MOVER_RADIUS } from "../engine/move/mover";
import { DRESSING, dressingBoxes, PLANTS_AND_PROPS, type DressingPiece } from "../places/practice-yard/dressing";
import { yardPlan } from "../places/practice-yard/plan";
import { CAPACITY, towerLayout } from "./towerLayout";
import type { TowerFacts } from "./towerLooks";

const WALL = yardPlan.wall.height;
const INSIDE = yardPlan.size / 2;
const inside = DRESSING.filter((p) => p.group !== "horizon");

function size(p: DressingPiece) {
  const b = glbNodeBox(glbJson(MODEL_FILES[p.group].file), p.node);
  if (!b) throw new Error(`${p.node} is not in ${MODEL_FILES[p.group].file}`);
  const quarter = Math.round(p.turn / (Math.PI / 2)) % 2 !== 0;
  return {
    x: (quarter ? b.d : b.w) * p.scale,
    z: (quarter ? b.w : b.d) * p.scale,
    h: (b.h + Math.min(0, b.minY)) * p.scale + p.y,
  };
}
const reach = (p: DressingPiece) => Math.hypot(size(p).x, size(p).z) / 2;
const rectGap = (p: DressingPiece, r: { minX: number; maxX: number; minZ: number; maxZ: number }) =>
  Math.hypot(Math.max(r.minX - p.x, 0, p.x - r.maxX), Math.max(r.minZ - p.z, 0, p.z - r.maxZ));

// The fullest town: 32 towers, every one with an unknown, the widest footprint.
const fullTown: TowerFacts[] = Array.from({ length: CAPACITY }, (_, i) => ({
  id: `T${i}`,
  size: { value: null, reason: "no price" },
  wall: { value: "brick", reason: null },
}));
const rows = towerLayout(fullTown).boxes.reduce(
  (r, b) => ({ minX: Math.min(r.minX, b.minX), maxX: Math.max(r.maxX, b.maxX), minZ: Math.min(r.minZ, b.minZ), maxZ: Math.max(r.maxZ, b.maxZ) }),
  { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity },
);

describe("S303-AC4: plants and props stay low and clear", () => {
  it("S303-AC4: every inside piece is a node in its file and stands wholly inside the wall", () => {
    expect(PLANTS_AND_PROPS.length).toBeGreaterThan(0);
    for (const p of inside) expect(Math.max(Math.abs(p.x), Math.abs(p.z)) + reach(p), `${p.node} at ${p.x}, ${p.z}`).toBeLessThanOrEqual(INSIDE);
  });
  it("S303-AC4: nothing inside is taller than the 1.2 m wall, except the stall corner and the one tent", () => {
    const tall = inside.filter((p) => size(p).h > WALL).map((p) => `${p.group}:${p.node}`);
    expect(tall.filter((n) => !n.startsWith("stall:")).sort()).toEqual(["props:tent"]);
  });
  it("S303-AC4: nothing stands within 1 m of the 32-tower rows", () => {
    for (const p of inside) expect(rectGap(p, rows) - reach(p), `${p.node} at ${p.x}, ${p.z}`).toBeGreaterThanOrEqual(1);
  });
  it("S303-AC4: nothing stands within 3 m of the spawn, or on S301's two boxes", () => {
    const { x, z } = yardPlan.spawn;
    for (const p of inside) {
      expect(Math.hypot(p.x - x, p.z - z) - reach(p), p.node).toBeGreaterThanOrEqual(3);
      for (const c of yardPlan.colliders) {
        const box = { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 };
        expect(rectGap(p, box) - reach(p), `${p.node} and the box at ${c.x}, ${c.z}`).toBeGreaterThan(0);
      }
    }
  });
  it("S303-AC4: a piece over 0.6 m wide is solid, its box covers it, and it turns only by quarters", () => {
    for (const p of inside) {
      const s = size(p);
      if (Math.max(s.x, s.z) <= 0.6) continue;
      expect(p.solid, `${p.node} at ${p.x}, ${p.z} is ${s.x.toFixed(2)} by ${s.z.toFixed(2)} m`).toBeDefined();
      expect(p.solid!.w, p.node).toBeGreaterThanOrEqual(s.x);
      expect(p.solid!.d, p.node).toBeGreaterThanOrEqual(s.z);
      expect(Math.abs(p.turn / (Math.PI / 2) - Math.round(p.turn / (Math.PI / 2)))).toBeLessThan(1e-9);
    }
  });
  it("S303-AC4: the solid boxes reach the mover and leave the spawn free", () => {
    const boxes = dressingBoxes();
    expect(boxes).toHaveLength(DRESSING.filter((p) => p.solid).length);
    const { x, z } = yardPlan.spawn;
    for (const b of boxes) expect(rectGap({ x, z } as DressingPiece, b)).toBeGreaterThan(MOVER_RADIUS);
  });
});
