// S309-AC2: the scatter stays 1.4 m clear of the full 32-tower rows. Here in world/ because the tower layout lives here
// (the ESLint folder boundary bars places/ from importing world/).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROUND_SCATTER, TOWER_ROWS_CLEAR } from "../places/practice-yard/dressing";
import { CAPACITY, towerLayout } from "./towerLayout";
import type { TowerFacts } from "./towerLooks";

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

describe("S309-AC2: grass keeps off the tower rows", () => {
  it("S309-AC2: the fixed clear rectangle is the 32-tower rows plus 1.4 m", () => {
    expect(TOWER_ROWS_CLEAR.minX).toBeCloseTo(rows.minX - 1.4, 9);
    expect(TOWER_ROWS_CLEAR.maxX).toBeCloseTo(rows.maxX + 1.4, 9);
    expect(TOWER_ROWS_CLEAR.minZ).toBeCloseTo(rows.minZ - 1.4, 9);
    expect(TOWER_ROWS_CLEAR.maxZ).toBeCloseTo(rows.maxZ + 1.4, 9);
  });
  it("S309-AC2: no scatter piece stands within 1.4 m of the rows", () => {
    for (const p of GROUND_SCATTER) {
      const gap = Math.hypot(Math.max(rows.minX - p.x, 0, p.x - rows.maxX), Math.max(rows.minZ - p.z, 0, p.z - rows.maxZ));
      expect(gap, `${p.node} at ${p.x}, ${p.z}`).toBeGreaterThanOrEqual(1.4);
    }
  });
  it("S309-AC2: scatter casts no shadow: only the stall group and named pieces cast", () => {
    const src = readFileSync(new URL("./Dressing.tsx", import.meta.url), "utf8");
    const cast = src.split("\n").filter((l) => /castShadow=|const cast =/.test(l)).join("\n");
    expect(cast).toContain('group === "stall"');
    expect(cast).not.toMatch(/plants|grass|rock/);
    for (const p of GROUND_SCATTER) expect(p.group).toBe("plants");
  });
});
