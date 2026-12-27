import { describe, expect, it } from "vitest";
import { MOVER_RADIUS } from "../engine/move/mover";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { edgeDistance, fogReasonNear, nearKind, nearestTower } from "./nearestTower";
import { CAPACITY, FOG_FOOTPRINT, towerLayout } from "./towerLayout";
import type { TowerFacts } from "./towerLooks";

const town = (n: number, fogEvery = 0): TowerFacts[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `T${i}`,
    size: fogEvery && i % fogEvery === 0 ? { value: null, reason: "no price" } : { value: "small", reason: null },
    wall: { value: "brick", reason: null },
  }));

const overlaps = (a: { minX: number; maxX: number; minZ: number; maxZ: number }, b: typeof a) =>
  a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;

describe("tower layout", () => {
  it("S302-AC11: one placed tower per company, in the answer's order", () => {
    const l = towerLayout(town(30));
    expect(l.placed.map((p) => p.id)).toEqual(town(30).map((t) => t.id));
    expect(l.boxes).toHaveLength(30);
    expect(l.overflow).toBe(0);
  });

  it("S302-AC11: past 32, the first 32 stand and the overflow count names the rest", () => {
    const l = towerLayout(town(41));
    expect(CAPACITY).toBe(32);
    expect(l.placed).toHaveLength(32);
    expect(l.placed.at(-1)!.id).toBe("T31");
    expect(l.overflow).toBe(9);
  });

  it("S302-AC11: an empty town places nothing", () => {
    expect(towerLayout([])).toEqual({ placed: [], overflow: 0, boxes: [] });
  });

  it("every tower stands inside the walls, clear of the yard's boxes and of each other", () => {
    const l = towerLayout(town(32, 3)); // unknowns have the widest footprint
    const yard = yardBoxes(yardPlan);
    const inner = yardPlan.size / 2;
    for (const b of l.boxes) {
      expect(b.minX).toBeGreaterThan(-inner);
      expect(b.maxX).toBeLessThan(inner);
      expect(b.minZ).toBeGreaterThan(-inner);
      expect(b.maxZ).toBeLessThan(inner);
      for (const y of yard) expect(overlaps(b, y)).toBe(false);
    }
    for (let i = 0; i < l.boxes.length; i++)
      for (let j = i + 1; j < l.boxes.length; j++) expect(overlaps(l.boxes[i]!, l.boxes[j]!)).toBe(false);
  });

  it("the figure (0.35 m radius) passes between any two towers with 0.3 m to spare, and spawns clear", () => {
    const l = towerLayout(town(32, 1));
    const xs = [...new Set(l.placed.map((p) => p.x))].sort((a, b) => a - b);
    const zs = [...new Set(l.placed.map((p) => p.z))].sort((a, b) => a - b);
    const need = 2 * MOVER_RADIUS + 0.3;
    expect(xs[1]! - xs[0]! - FOG_FOOTPRINT).toBeGreaterThanOrEqual(need - 1e-9);
    expect(zs[1]! - zs[0]! - FOG_FOOTPRINT).toBeGreaterThanOrEqual(need - 1e-9);
    for (const b of l.boxes) expect(yardPlan.spawn.z).toBeGreaterThan(b.maxZ);
  });

  it("S313-AC6: fog towers use the fog footprint and their collider matches it", () => {
    const l = towerLayout(town(2, 2));
    expect(l.placed[0]!.fog).toBe(true);
    expect(l.placed[0]!.side).toBe(FOG_FOOTPRINT);
    expect(l.boxes[0]!.maxX - l.boxes[0]!.minX).toBeCloseTo(FOG_FOOTPRINT);
  });
});

describe("nearest tower", () => {
  const placed = towerLayout(town(3, 1)).placed;
  const first = placed[0]!;

  it("S313-AC6: the reason shows within 2 m of the edge, measured from the edge, not the centre", () => {
    const edge = first.x + first.side / 2;
    expect(nearestTower({ x: edge + 1.99, z: first.z }, [first])?.id).toBe(first.id);
    expect(nearestTower({ x: edge + 2.01, z: first.z }, [first])).toBeNull();
  });

  it("S313-AC6: the closer of two towers wins", () => {
    const [a, b] = placed;
    const mid = (a!.x + b!.x) / 2;
    expect(nearestTower({ x: mid + 0.1, z: a!.z }, placed)?.id).toBe(b!.id);
  });

  it("S313-AC6: next to a fog tower the line names it and gives its reason; next to a known tower or far away, none", () => {
    const mixed = towerLayout(town(2, 2)).placed; // T0 fog, T1 known
    const [fogT, knownT] = mixed;
    expect(fogReasonNear({ x: fogT!.x, z: fogT!.z + 1.5 }, mixed)).toBe("T0: no price");
    expect(fogReasonNear({ x: knownT!.x + 1.2, z: knownT!.z }, mixed)).toBeNull();
    expect(fogReasonNear({ x: 0, z: 10 }, mixed)).toBeNull();
    expect(fogReasonNear(null, mixed)).toBeNull();
    const named = towerLayout([{ ...town(1, 1)[0]!, name: "Pip's Lemonade" }]).placed;
    expect(fogReasonNear({ x: named[0]!.x, z: named[0]!.z + 1.5 }, named)).toBe("Pip's Lemonade: no price");
  });

  it("S201-AC17: next to says clear, fog or none, by the same 2 m reach", () => {
    const mixed = towerLayout(town(2, 2)).placed; // T0 fog, T1 known
    const [fogT, knownT] = mixed;
    expect(nearKind({ x: fogT!.x, z: fogT!.z + 1.5 }, mixed)).toBe("fog");
    expect(nearKind({ x: knownT!.x + 1.2, z: knownT!.z }, mixed)).toBe("clear");
    expect(nearKind({ x: 0, z: 10 }, mixed)).toBe("none");
    expect(nearKind(null, mixed)).toBe("none");
    expect(nearKind({ x: knownT!.x + knownT!.side / 2 + 2.01, z: knownT!.z }, [knownT!])).toBe("none");
  });

  it("S313-AC6: the guide counts a tower with either unknown, or both, as fog", () => {
    const at = (size: string | null, wall: string | null) =>
      towerLayout([{ id: "pip", size: { value: size, reason: size ? null : "no price" }, wall: { value: wall, reason: wall ? null : "no report" } }]).placed;
    for (const placed of [at(null, "brick"), at("small", null), at(null, null)]) {
      expect(nearKind({ x: placed[0]!.x, z: placed[0]!.z + 1.5 }, placed)).toBe("fog");
    }
    const known = at("small", "brick");
    expect(nearKind({ x: known[0]!.x, z: known[0]!.z + 1.5 }, known)).toBe("clear");
  });

  it("an unknown position finds no tower", () => {
    expect(nearestTower({ x: Number.NaN, z: 0 }, placed)).toBeNull();
  });

  it("edge distance is 0 inside and Pythagoras at a corner", () => {
    expect(edgeDistance(0, 0, 0, 0, 2)).toBe(0);
    expect(edgeDistance(4, 5, 0, 0, 2)).toBeCloseTo(5);
  });
});
