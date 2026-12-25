import { describe, expect, it } from "vitest";
import { yardPlan } from "../places/practice-yard/plan";
import { landPlan } from "../places/holding-land/plan";
import { grassShade, groundLines, hash01, PATCH, PATH, pathShade, southWall, WALL_STONE, wallStones } from "./yardLook";

const mid = yardPlan.size / 2 + yardPlan.wall.thickness / 2;

describe("S307 yard ground and wall top", () => {
  it("S307-AC5: the same point gives the same shade, on every load", () => {
    for (const [x, z] of [[0, 0], [3.3, -7.1], [-19.5, 19.5], [12, -4]]) {
      expect(grassShade(x, z)).toBe(grassShade(x, z));
      expect(pathShade(x, z, yardPlan)).toBe(pathShade(x, z, yardPlan));
    }
    expect(hash01(3, -2)).toBe(hash01(3, -2));
  });

  it("S307-AC5: shades stay between 0 and 1, and differ between 4 m cells", () => {
    const seen = new Set<number>();
    for (let x = -20; x <= 20; x += 0.5) {
      for (let z = -20; z <= 20; z += 0.5) {
        const s = grassShade(x, z);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(1);
      }
    }
    for (let i = -5; i <= 5; i += 1) seen.add(Math.round(grassShade(i * PATCH, 0) * 100));
    expect(PATCH).toBe(4);
    expect(seen.size).toBeGreaterThan(5); // cell corners take their own tones: patches, not one flat colour
  });

  it("S314-AC6: the ground costs under 4,500 triangles, and looks as it did at two vertices a metre", () => {
    for (const plan of [yardPlan, landPlan]) {
      const { xs, zs } = groundLines(plan);
      for (const l of [xs, zs]) {
        expect([l[0], l.at(-1)]).toEqual([-plan.size / 2, plan.size / 2]);
        for (let i = 1; i < l.length; i += 1) expect([0.5, 1]).toContain(l[i] - l[i - 1]);
      }
      expect((xs.length - 1) * (zs.length - 1) * 2).toBeLessThan(4500);
      const cell = (l: readonly number[], v: number) => Math.min(l.filter((a) => a <= v).length, l.length - 1) - 1;
      const drawn = (shade: (x: number, z: number) => number, x: number, z: number) => {
        const i = cell(xs, x);
        const k = cell(zs, z);
        const fx = (x - xs[i]) / (xs[i + 1] - xs[i]);
        const fz = (z - zs[k]) / (zs[k + 1] - zs[k]);
        const at = (a: number, b: number) => shade(xs[a], zs[b]);
        return (at(i, k) * (1 - fx) + at(i + 1, k) * fx) * (1 - fz) + (at(i, k + 1) * (1 - fx) + at(i + 1, k + 1) * fx) * fz;
      };
      let grass = 0;
      let path = 0;
      for (let x = -plan.size / 2; x <= plan.size / 2; x += 0.5) {
        for (let z = -plan.size / 2; z <= plan.size / 2; z += 0.5) {
          grass = Math.max(grass, Math.abs(drawn(grassShade, x, z) - grassShade(x, z)));
          path = Math.max(path, Math.abs(drawn((a, b) => pathShade(a, b, plan), x, z) - pathShade(x, z, plan)));
        }
      }
      expect(path, "the path's edge").toBeLessThan(1e-9);
      expect(grass, "the grass tones, of the step between two near greens").toBeLessThan(0.06);
    }
  });

  it("S307-AC5: the path is 1 on the spawn's line from 2 m south of it to z = -7.4, and 0 aside and north of it", () => {
    const { x, z } = yardPlan.spawn;
    expect(PATH.halfWidth * 2).toBe(1.6);
    expect(PATH.north).toBe(-7.4);
    for (const zz of [z + 2, z, 0, -7.4]) expect(pathShade(x, zz, yardPlan)).toBe(1);
    expect(pathShade(x + 0.8, 0, yardPlan)).toBe(1);
    expect(pathShade(x + 2, 0, yardPlan)).toBe(0);
    expect(pathShade(x - 2, 0, yardPlan)).toBe(0);
    expect(pathShade(x, -7.6, yardPlan)).toBe(0);
    expect(pathShade(x, z + 2.2, yardPlan)).toBe(0);
    const edge = pathShade(x + 1.05, 0, yardPlan);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(1);
  });

  it("S307-AC6: stones land on all four corners once and 1.0 to 1.4 m apart", () => {
    const stones = wallStones(yardPlan);
    const key = ([x, z]: readonly [number, number]) => `${x},${z}`;
    const keys = stones.map(key);
    expect(new Set(keys).size).toBe(keys.length); // no stone twice
    for (const c of [[-mid, -mid], [mid, -mid], [mid, mid], [-mid, mid]] as const) expect(keys.filter((k) => k === key(c))).toHaveLength(1);
    const north = stones.filter(([, z]) => z === -mid).map(([x]) => x).sort((a, b) => a - b);
    const west = stones.filter(([x]) => x === -mid).map(([, z]) => z).sort((a, b) => a - b);
    for (const line of [north, west]) {
      for (let i = 1; i < line.length; i += 1) {
        const gap = line[i] - line[i - 1];
        expect(gap).toBeGreaterThanOrEqual(1.0);
        expect(gap).toBeLessThanOrEqual(1.4);
      }
    }
    expect(Math.abs(WALL_STONE.step - 1.2)).toBeLessThan(1e-9);
  });

  it("S307-AC6: no stone stands off the wall, and the wall's own height is unchanged", () => {
    for (const [x, z] of wallStones(yardPlan)) {
      const onLine = Math.abs(Math.abs(x) - mid) < 1e-9 || Math.abs(Math.abs(z) - mid) < 1e-9;
      expect(onLine).toBe(true);
      expect(Math.abs(x)).toBeLessThanOrEqual(mid + 1e-9);
      expect(Math.abs(z)).toBeLessThanOrEqual(mid + 1e-9);
    }
    expect(yardPlan.wall.height).toBe(1.2);
    expect(WALL_STONE.side).toBeLessThanOrEqual(yardPlan.wall.thickness);
  });
});

describe("S103 the way out of a land shows", () => {
  const { gate, size, wall } = landPlan;
  const south = size / 2 + wall.thickness / 2;

  it("S103-AC1: the south wall is open between the gate's posts and closed beside them, up to the corners", () => {
    const [west, east] = southWall(landPlan);
    expect(west).toEqual([-(size / 2 + wall.thickness), gate.x - gate.apart / 2]);
    expect(east).toEqual([gate.x + gate.apart / 2, size / 2 + wall.thickness]);
    // Each end is inside a post, so no crack shows beside it.
    expect(Math.abs(west[1] - (gate.x - gate.apart / 2))).toBeLessThan(gate.post / 2);
  });

  it("S103-AC1: no wall stone hangs in the gate, and the path reaches it", () => {
    const row = wallStones(landPlan).filter(([, z]) => z === south).map(([x]) => x);
    expect(row.length).toBeGreaterThan(10);
    for (const x of row) expect(Math.abs(x - gate.x) - WALL_STONE.side / 2).toBeGreaterThanOrEqual(gate.apart / 2);
    expect(pathShade(gate.x, gate.z, landPlan)).toBe(1);
  });

  it("S103-AC1: the yard's own wall has no gate and stays whole", () => {
    expect(southWall(yardPlan)).toEqual([[-(yardPlan.size / 2 + yardPlan.wall.thickness), yardPlan.size / 2 + yardPlan.wall.thickness]]);
  });
});
