// S309-AC6: S301's two boxes drawn as cargo piles from the props file, every piece inside its box (plan decision 3).
import { describe, expect, it } from "vitest";
import { glbJson, glbNodeBox } from "../../engine/assets/glbJson";
import { MODEL_FILES } from "../../engine/assets/modelFiles";
import { CARGO, DRESSING, type DressingPiece } from "./dressing";
import { yardPlan } from "./plan";

const box = (p: DressingPiece) => {
  const b = glbNodeBox(glbJson(MODEL_FILES[p.group].file), p.node);
  if (!b) throw new Error(`${p.node} is not in ${MODEL_FILES[p.group].file}`);
  return b;
};
/** The piece's footprint corners at its turn, metres, in yard axes (the node's box is centred on its origin). */
const corners = (p: DressingPiece) => {
  const b = box(p);
  const hw = (b.w * p.scale) / 2;
  const hd = (b.d * p.scale) / 2;
  const c = Math.cos(p.turn);
  const s = Math.sin(p.turn);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [p.x + x * c + z * s, p.z - x * s + z * c] as const);
};
const top = (p: DressingPiece) => p.y + (box(p).h + Math.min(0, box(p).minY)) * p.scale;
const inBox = (x: number, z: number, c: (typeof yardPlan.colliders)[number]) =>
  Math.abs(x - c.x) <= c.w / 2 + 1e-9 && Math.abs(z - c.z) <= c.d / 2 + 1e-9;

describe("S309-AC6: the two boxes become cargo piles", () => {
  it("S309-AC6: the piles are crates, barrels and sacks from the props file, on both boxes", () => {
    for (const p of CARGO) {
      expect(p.group).toBe("props");
      expect(["crate_A_big", "crate_B_small", "barrel", "sack"]).toContain(p.node);
    }
    for (const c of yardPlan.colliders) expect(CARGO.filter((p) => inBox(p.x, p.z, c)).length, `pile on the box at ${c.x}, ${c.z}`).toBeGreaterThanOrEqual(8);
  });
  it("S309-AC6: every cargo piece is wholly inside one box's footprint and at most 2 m tall", () => {
    for (const p of CARGO) {
      const home = yardPlan.colliders.find((c) => inBox(p.x, p.z, c));
      expect(home, `${p.node} at ${p.x}, ${p.z} stands on a box`).toBeDefined();
      for (const [x, z] of corners(p)) expect(inBox(x, z, home!), `${p.node} at ${p.x}, ${p.z}: corner ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
      expect(top(p), p.node).toBeLessThanOrEqual(2);
      expect(p.y).toBeGreaterThanOrEqual(0);
    }
  });
  it("S309-AC6, S112-AC5: the colliders are the plan's two boxes, the north one drawn back off the rings, and the cargo adds no solid", () => {
    expect(yardPlan.colliders).toEqual([
      { x: -8, z: -5.75, w: 4, d: 2.5 },
      { x: 9, z: 7, w: 3, d: 5 },
    ]);
    for (const p of CARGO) expect(p.solid).toBeUndefined();
    for (const p of CARGO) expect(DRESSING).not.toContain(p); // S303-AC4 keeps the rest of the dressing off the boxes
  });
  it("S309-AC6: a stacked piece rests on a crate's top", () => {
    const crateTop = box({ group: "props", node: "crate_A_big" } as DressingPiece).h * CARGO.find((p) => p.node === "crate_A_big")!.scale;
    for (const p of CARGO.filter((q) => q.y > 0)) {
      const under = CARGO.filter((q) => q !== p && q.y === 0 && Math.hypot(q.x - p.x, q.z - p.z) < 0.6);
      expect(under.length, `${p.node} at ${p.x}, ${p.z} has something under it`).toBeGreaterThan(0);
      expect(under.some((q) => Math.abs(top(q) - p.y) < 0.06), `${p.node} at height ${p.y} rests on a top (crate ${crateTop.toFixed(2)})`).toBe(true);
    }
  });
});
