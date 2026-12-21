// S309-AC2: grass tufts and pebbles over the open ground, the same every load, never in a clear zone (plan decision 2).
import { describe, expect, it, vi } from "vitest";
import { glbJson, glbNodeBox } from "../../engine/assets/glbJson";
import { MODEL_FILES } from "../../engine/assets/modelFiles";
import {
  DRESSING,
  GROUND_SCATTER,
  PATH_CLEAR,
  PIECE_CLEAR,
  PLANTS_AND_PROPS,
  SCATTER,
  SPAWN_CLEAR,
  STALL,
  scatterClear,
  type DressingPiece,
} from "./dressing";
import { yardPlan } from "./plan";

const size = (p: DressingPiece) => {
  const b = glbNodeBox(glbJson(MODEL_FILES[p.group].file), p.node);
  if (!b) throw new Error(`${p.node} is not in ${MODEL_FILES[p.group].file}`);
  return { wide: Math.max(b.w, b.d) * p.scale, tall: (b.h + Math.min(0, b.minY)) * p.scale };
};
const at = (p: DressingPiece) => `${p.node} at ${p.x}, ${p.z}`;
const gap = (x: number, z: number, c: { x: number; z: number; w: number; d: number }) =>
  Math.hypot(Math.max(c.x - c.w / 2 - x, 0, x - c.x - c.w / 2), Math.max(c.z - c.d / 2 - z, 0, z - c.z - c.d / 2));

describe("S309-AC2: grass and pebbles on the open ground", () => {
  it("S309-AC2: between 60 and 160 pieces, all grass tufts or pebbles from the forest file, all in the dressing", () => {
    expect(GROUND_SCATTER.length).toBeGreaterThanOrEqual(60);
    expect(GROUND_SCATTER.length).toBeLessThanOrEqual(160);
    for (const p of GROUND_SCATTER) {
      expect(p.group).toBe("plants");
      expect(["grass_1_a", "grass_2_a", "rock_2_a"]).toContain(p.node);
      expect(glbNodeBox(glbJson(MODEL_FILES.plants.file), p.node), p.node).not.toBeNull();
      expect(DRESSING).toContain(p);
    }
    expect(GROUND_SCATTER.some((p) => p.node === "rock_2_a")).toBe(true);
  });
  it("S309-AC2: every load and every town gets the same scatter; ?seed does not move it", async () => {
    vi.resetModules();
    const again = await import("./dressing");
    expect(again.GROUND_SCATTER).not.toBe(GROUND_SCATTER); // a fresh build, not the cached list
    expect(JSON.stringify(again.GROUND_SCATTER)).toBe(JSON.stringify(GROUND_SCATTER));
  });
  it("S309-AC2: none stands on the path or within 1.6 m of its middle line", () => {
    const { x: sx, z: sz } = yardPlan.spawn;
    expect(PATH_CLEAR.halfWidth).toBe(1.6);
    expect(PATH_CLEAR.north).toBeLessThanOrEqual(-7.4); // S307's path ends at the first tower row's front
    expect(PATH_CLEAR.south).toBeGreaterThanOrEqual(sz + 2);
    for (const p of GROUND_SCATTER) {
      const onPathLine = p.z > PATH_CLEAR.north && p.z < PATH_CLEAR.south;
      if (onPathLine) expect(Math.abs(p.x - sx), at(p)).toBeGreaterThanOrEqual(1.6);
    }
  });
  it("S309-AC2: none within 3.5 m of the spawn, 0.8 m of the cart, S301's boxes or a solid piece", () => {
    expect(SPAWN_CLEAR).toBe(3.5);
    expect(PIECE_CLEAR).toBe(0.8);
    const solids = [...PLANTS_AND_PROPS, ...STALL].filter((p) => p.solid);
    for (const p of GROUND_SCATTER) {
      expect(Math.hypot(p.x - yardPlan.spawn.x, p.z - yardPlan.spawn.z), at(p)).toBeGreaterThanOrEqual(3.5);
      for (const c of [...yardPlan.colliders, yardPlan.cart]) expect(gap(p.x, p.z, c), at(p)).toBeGreaterThanOrEqual(0.8);
      for (const s of solids) expect(gap(p.x, p.z, { x: s.x, z: s.z, w: s.solid!.w, d: s.solid!.d }), `${at(p)} by ${s.node}`).toBeGreaterThanOrEqual(0.8);
    }
  });
  it("S309-AC2: none within 1.4 m of the wall's inner face", () => {
    const inner = yardPlan.size / 2;
    expect(SCATTER.reach).toBe(inner - 1.4);
    for (const p of GROUND_SCATTER) expect(inner - Math.max(Math.abs(p.x), Math.abs(p.z)), at(p)).toBeGreaterThanOrEqual(1.4 - 1e-9);
  });
  it("S309-AC2: each is at most 0.6 m wide and 1.1 m tall, walk-through (not solid)", () => {
    for (const p of GROUND_SCATTER) {
      const s = size(p);
      expect(s.wide, at(p)).toBeLessThanOrEqual(0.6);
      expect(s.tall, at(p)).toBeLessThanOrEqual(1.1);
      expect(p.solid, at(p)).toBeUndefined();
    }
  });
  it("S309-AC2: the clear test refuses each zone and allows open grass", () => {
    expect(scatterClear(yardPlan.spawn.x, yardPlan.spawn.z)).toBe(false);
    expect(scatterClear(yardPlan.spawn.x, 0)).toBe(false); // the path
    expect(scatterClear(0, -12)).toBe(false); // the tower rows
    expect(scatterClear(yardPlan.cart.x, yardPlan.cart.z)).toBe(false);
    expect(scatterClear(19.5, 0)).toBe(false); // against the wall
    expect(scatterClear(-12, 6)).toBe(true); // open grass west of the spawn
  });
});
