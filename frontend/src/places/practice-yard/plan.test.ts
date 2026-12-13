import { describe, expect, it } from "vitest";
import { dressingBoxes } from "./dressing";
import { yardPlan } from "./plan";

describe("yard plan", () => {
  it("S301-AC4: the yard is a 40 m square with an edge wall", () => {
    expect(yardPlan.size).toBe(40);
    expect(yardPlan.wall.height).toBeGreaterThan(0);
    expect(yardPlan.wall.thickness).toBeGreaterThan(0);
  });
  it("S301-AC4: two plain boxes are colliders, inside the yard", () => {
    expect(yardPlan.colliders).toHaveLength(2);
    const h = yardPlan.size / 2;
    for (const c of yardPlan.colliders) {
      expect(c.w).toBeGreaterThan(0);
      expect(c.d).toBeGreaterThan(0);
      expect(Math.abs(c.x) + c.w / 2).toBeLessThan(h);
      expect(Math.abs(c.z) + c.d / 2).toBeLessThan(h);
    }
  });
  it("S301-AC4: the spawn is inside the yard and clear of every box", () => {
    const { x, z } = yardPlan.spawn;
    expect(Math.abs(x)).toBeLessThan(yardPlan.size / 2);
    expect(Math.abs(z)).toBeLessThan(yardPlan.size / 2);
    for (const c of yardPlan.colliders) {
      const inside = Math.abs(x - c.x) < c.w / 2 + 0.35 && Math.abs(z - c.z) < c.d / 2 + 0.35;
      expect(inside).toBe(false);
    }
  });
  it("S101-AC1: the cart stands inside the yard, clear of the spawn, the boxes and the tower rows", () => {
    const c = yardPlan.cart;
    const h = yardPlan.size / 2;
    expect(Math.abs(c.x) + c.w / 2).toBeLessThan(h);
    expect(Math.abs(c.z) + c.d / 2).toBeLessThan(h);
    const { x, z } = yardPlan.spawn;
    expect(Math.abs(x - c.x) < c.w / 2 + 0.35 && Math.abs(z - c.z) < c.d / 2 + 0.35).toBe(false);
    for (const b of yardPlan.colliders) {
      const overlap = Math.abs(b.x - c.x) < (b.w + c.w) / 2 && Math.abs(b.z - c.z) < (b.d + c.d) / 2;
      expect(overlap).toBe(false);
    }
    for (const b of dressingBoxes()) {
      const overlap = b.minX < c.x + c.w / 2 && b.maxX > c.x - c.w / 2 && b.minZ < c.z + c.d / 2 && b.maxZ > c.z - c.d / 2;
      expect(overlap).toBe(false);
    }
    // The tower rows end about 9 m north of the centre (S302 plan decision 1); the cart stands south of the centre.
    expect(c.z - c.d / 2).toBeGreaterThan(0);
  });
  it("S101-AC1: the cart sits inside the arrival camera's 5 m fit radius around the spawn", () => {
    const c = yardPlan.cart;
    const far = Math.hypot(Math.abs(c.x - yardPlan.spawn.x) + c.w / 2, Math.abs(c.z - yardPlan.spawn.z) + c.d / 2);
    expect(far).toBeLessThanOrEqual(5);
  });
});
