import { describe, expect, it } from "vitest";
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
});
