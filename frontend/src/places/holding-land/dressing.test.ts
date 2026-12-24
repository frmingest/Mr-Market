// S103-AC14: the land's plants, props and Pip's stall (S103 plan, "Frontend and 3D"; D-028). No new file is fetched.
import { describe, expect, it } from "vitest";
import { glbJson, glbNodeBox } from "../../engine/assets/glbJson";
import { MODEL_FILES, type DressingPiece } from "../../engine/assets/modelFiles";
import { MOVER_RADIUS } from "../../engine/move/mover";
import { landDressing, LAND_PLANTS, LAND_STALL } from "./dressing";
import { landColliders, landPlan, landSpots } from "./plan";

const all = landDressing("pip", true);
const reach = (p: DressingPiece) => {
  const b = glbNodeBox(glbJson(MODEL_FILES[p.group].file), p.node);
  if (!b) throw new Error(`${p.node} is not in ${MODEL_FILES[p.group].file}`);
  return Math.hypot(b.w * p.scale, b.d * p.scale) / 2;
};

describe("S103 land dressing", () => {
  it("S103-AC14: stall only on Pip's practice land", () => {
    expect(LAND_STALL.length).toBeGreaterThan(0);
    expect(landDressing("pip", true)).toEqual([...LAND_PLANTS, ...LAND_STALL]);
    for (const [id, practice] of [
      ["pip", false],
      ["other", true],
      ["other", false],
      ["", true],
      [null, true],
      [undefined, true],
    ] as const) {
      expect(landDressing(id, practice), `${String(id)} ${practice}`).toEqual(LAND_PLANTS);
    }
    expect(LAND_PLANTS.some((p) => p.group === "stall")).toBe(false);
  });

  it("S103-AC14: about 12 plants and props, each a node in a file the yard already loads", () => {
    expect(LAND_PLANTS).toHaveLength(12);
    for (const p of all) expect(glbNodeBox(glbJson(MODEL_FILES[p.group].file), p.node), p.node).not.toBeNull();
    expect(all.every((p) => ["plants", "props", "stall"].includes(p.group))).toBe(true);
  });

  it("S103-AC14: every piece stands inside the wall", () => {
    for (const p of all) expect(Math.max(Math.abs(p.x), Math.abs(p.z)) + reach(p), `${p.node} at ${p.x}, ${p.z}`).toBeLessThanOrEqual(landPlan.size / 2);
  });

  it("S103-AC14: no piece covers the spawn or a spot, and no solid one comes within 2 m of either", () => {
    const places = [{ id: "spawn", ...landPlan.spawn, w: 2 * MOVER_RADIUS, d: 2 * MOVER_RADIUS }, ...landSpots(2.7), ...landColliders(2.7).map((c, i) => ({ id: `box ${i}`, ...c }))];
    for (const p of all) {
      for (const s of places) {
        const gap = Math.hypot(Math.max(Math.abs(p.x - s.x) - s.w / 2, 0), Math.max(Math.abs(p.z - s.z) - s.d / 2, 0));
        expect(gap, `${p.node} at ${p.x}, ${p.z} and ${s.id}`).toBeGreaterThan(p.solid ? 2 + Math.max(p.solid.w, p.solid.d) / 2 : reach(p));
      }
    }
  });

  it("S103-AC14: the list is frozen data, the same every time", () => {
    for (const list of [LAND_PLANTS, LAND_STALL, landDressing("pip", true), landDressing(null, false)]) expect(Object.isFrozen(list)).toBe(true);
    for (const p of all) {
      expect(Object.isFrozen(p)).toBe(true);
      for (const n of [p.x, p.y, p.z, p.turn, p.scale]) expect(Number.isFinite(n)).toBe(true);
    }
  });
});
