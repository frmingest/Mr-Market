// S103-AC14: the land's plan (S103 plan decision 4). Pure data: where the four spots stand and what blocks the hero.
import { describe, expect, it } from "vitest";
import { MOVER_RADIUS } from "../../engine/move/mover";
import { landColliders, landPlan, landSpots, type LandSpot } from "./plan";

/** The widest keep a land draws: a haze 1.8 m wide, 1.5 times as large. */
const FOG_KEEP = 2.7;
const KEEP = 2.4;

type Rect = { x: number; z: number; w: number; d: number };
const gap = (a: Rect, b: Rect) =>
  Math.hypot(Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, 0), Math.max(Math.abs(a.z - b.z) - (a.d + b.d) / 2, 0));
const spawn = { ...landPlan.spawn, w: 0, d: 0 };

describe("S103 land plan", () => {
  it("S103-AC14: the land is 32 m square with a 1.2 m wall, spawn, keep, stone, cart and gate where the plan puts them", () => {
    expect(landPlan.size).toBe(32);
    expect(landPlan.wall).toEqual({ height: 1.2, thickness: 0.5 });
    expect(landPlan.spawn).toEqual({ x: 0, z: 10 });
    expect(landPlan.keep).toEqual({ x: 0, z: -10, scale: 1.5 });
    expect(landPlan.stone).toEqual({ x: -3.6, z: 0, w: 1.2, d: 0.8 });
    expect(landPlan.cart).toEqual({ x: 3.6, z: 1, w: 2.4, d: 1.6 });
    expect(landPlan.gate).toMatchObject({ x: 0, z: 16, postHeight: 1.4 });
    expect(landPlan.startPitch).toBe(0.2);
  });

  it("S103-AC14: there are four spots, over 4 m apart and over 2 m from the spawn", () => {
    for (const side of [KEEP, FOG_KEEP]) {
      const spots: readonly LandSpot[] = landSpots(side);
      expect(spots.map((s) => s.id)).toEqual(["door", "stone", "cart", "gate"]);
      for (const a of spots) {
        expect(gap(a, spawn), `${a.id} from spawn`).toBeGreaterThan(2);
        for (const b of spots) if (a !== b) expect(gap(a, b), `${a.id} to ${b.id}`).toBeGreaterThan(4);
      }
    }
  });

  it("S103-AC14: the keep, the stone, the cart and both gate posts block, clear of the spawn", () => {
    for (const side of [KEEP, FOG_KEEP]) {
      const boxes = landColliders(side);
      expect(boxes).toHaveLength(5);
      expect(boxes[0]).toEqual({ x: 0, z: -10, w: side, d: side });
      expect(boxes[1]).toEqual(landPlan.stone);
      expect(boxes[2]).toEqual(landPlan.cart);
      for (const b of boxes) expect(gap(b, spawn)).toBeGreaterThan(2);
    }
  });

  it("S103-AC14: the gate's posts leave room for the hero to walk between them", () => {
    const [, , , left, right] = landColliders(KEEP);
    expect(left!.z).toBe(16);
    expect(right!.z).toBe(16);
    expect(left!.x).toBe(-right!.x);
    expect(right!.x - left!.x - left!.w).toBeGreaterThan(2 * MOVER_RADIUS);
  });

  it("S103-AC14: an unknown keep size builds no collider list", () => {
    for (const bad of [Number.NaN, 0, -1, Number.POSITIVE_INFINITY]) expect(() => landColliders(bad)).toThrow();
  });
});
