import { describe, expect, it } from "vitest";
import { type PlacedTower, towerLayout } from "./towerLayout";
import { SIZE_HEIGHTS, type SizeWord, type TowerFacts, WALL_LOOKS, type WallWord } from "./towerLooks";
import { BAND, batchCount, CLOUD, crownKind, DOOR, FOOT_MIST, keepBatches, keepParts, MERLON, merlons, PLINTH, PUFF_FLAT, SCAFFOLD, SHAFT_SIDE } from "./towerShape";

const SIZES = Object.keys(SIZE_HEIGHTS) as SizeWord[];
const WALLS = Object.keys(WALL_LOOKS) as WallWord[];

const facts = (id: string, size: string | null, wall: string | null): TowerFacts => ({
  id,
  name: id,
  size: { value: size, reason: size ? null : "size not stored" },
  wall: { value: wall, reason: wall ? null : "sector not stored" },
});

/** Every size with every wall word, placed as the yard places them. */
function everyKeep(): PlacedTower[] {
  const towers = SIZES.flatMap((s) => WALLS.map((w) => facts(`${s}-${w}`, s, w)));
  return [...towerLayout(towers).placed];
}

describe("S307 keeps", () => {
  it("S307-AC1: a keep's highest point is the size height for every size and crown", () => {
    for (const t of everyKeep()) {
      const k = keepParts(t)!;
      expect(k).not.toBeNull();
      const bandTop = k.band.bottom + BAND.height;
      const top = k.crown === "flat" ? bandTop : bandTop + MERLON.height;
      expect(top).toBeCloseTo(t.height, 6);
      expect(k.top).toBe(t.height);
      expect(k.shaft.bottom).toBe(PLINTH.height);
      expect(k.shaft.bottom + k.shaft.height).toBeCloseTo(k.band.bottom, 6);
      expect(k.shaft.height).toBeGreaterThan(0);
    }
  });

  it("S307-AC1: every part fits the 1.6 m footprint", () => {
    for (const t of everyKeep()) {
      const half = t.side / 2;
      expect(t.side).toBe(1.6);
      expect(PLINTH.side / 2).toBeLessThanOrEqual(half);
      expect(BAND.side / 2).toBeLessThanOrEqual(half);
      expect(SHAFT_SIDE / 2 + DOOR.depth).toBeLessThanOrEqual(half);
      for (const [x, z] of merlons(keepParts(t)!.crown)) {
        expect(Math.abs(x) + MERLON.side / 2).toBeLessThanOrEqual(BAND.side / 2 + 1e-9);
        expect(Math.abs(z) + MERLON.side / 2).toBeLessThanOrEqual(BAND.side / 2 + 1e-9);
      }
    }
  });

  it("S307-AC1: the door stands on the plinth and never meets the band", () => {
    for (const t of everyKeep()) {
      const k = keepParts(t)!;
      expect(k.door.bottom).toBe(PLINTH.height);
      expect(k.door.height).toBeGreaterThan(0.5);
      expect(k.door.bottom + k.door.height).toBeLessThanOrEqual(k.band.bottom - 0.05 + 1e-9);
      // The drawn door is one shared piece, DOOR.height tall: it must clear the band on every keep too.
      expect(k.door.height).toBe(DOOR.height);
      expect(PLINTH.height + DOOR.height).toBeLessThanOrEqual(k.band.bottom - 0.05 + 1e-9);
    }
  });

  it("S307-AC1: places and colliders are the layout's, unchanged", () => {
    const towers = WALLS.map((w) => facts(w, "medium", w));
    const layout = towerLayout(towers);
    layout.placed.forEach((p, i) => {
      expect(layout.boxes[i]).toEqual({ minX: p.x - 0.8, maxX: p.x + 0.8, minZ: p.z - 0.8, maxZ: p.z + 0.8 });
    });
  });

  it("S307-AC2: basalt, granite and brick have eight battlements, timber six, rotted three, not applicable none", () => {
    const count = (w: WallWord) => merlons(crownKind(WALL_LOOKS[w])!).length;
    expect(count("basalt")).toBe(8);
    expect(count("granite")).toBe(8);
    expect(count("brick")).toBe(8);
    expect(count("timber")).toBe(6);
    expect(count("rotted")).toBe(3);
    expect(count("not_applicable")).toBe(0);
  });

  it("S307-AC2: timber loses the east and west middles; rotted keeps the north-west, south-east and south-west corners", () => {
    const h = (BAND.side - MERLON.side) / 2;
    const has = (list: ReadonlyArray<readonly [number, number]>, x: number, z: number) => list.some(([a, b]) => a === x && b === z);
    const timber = merlons("gapped");
    expect(has(timber, h, 0)).toBe(false);
    expect(has(timber, -h, 0)).toBe(false);
    const rotted = merlons("broken");
    expect(has(rotted, -h, -h)).toBe(true); // north-west (+z is south)
    expect(has(rotted, h, h)).toBe(true); // south-east
    expect(has(rotted, -h, h)).toBe(true); // south-west
    expect(has(rotted, h, -h)).toBe(false);
  });

  it("S307-AC2: the same word always gives the same battlements", () => {
    for (const w of WALLS) {
      const a = merlons(crownKind(WALL_LOOKS[w])!);
      const b = merlons(crownKind(WALL_LOOKS[w])!);
      expect(a).toEqual(b);
    }
  });

  it("S313-AC1: an unread wall is a keep with a band, no battlements, a scaffold and foot mist, and no cloud", () => {
    const { placed } = towerLayout([facts("a", "great", null), facts("b", "tiny", "made_up")]);
    for (const t of placed) {
      const k = keepParts(t);
      expect(k.crown).toBe("scaffold");
      expect(merlons(k.crown)).toHaveLength(0);
      expect(k.band.bottom + BAND.height).toBeCloseTo(t.height, 6);
      expect(PLINTH.height + DOOR.height).toBeLessThanOrEqual(k.band.bottom - 0.05 + 1e-9);
    }
    const b = keepBatches(placed);
    expect(b.shafts).toHaveLength(2);
    expect(b.unread).toHaveLength(2);
    expect(b.unsized).toHaveLength(0);
  });

  it("S313-AC2: an unknown size keeps its battlements, and its cloud ends below the crown band", () => {
    const { placed } = towerLayout([facts("a", null, "granite"), facts("b", null, "timber")]);
    const b = keepBatches(placed);
    expect(b.unsized).toHaveLength(2);
    expect(b.unread).toHaveLength(0);
    expect(b.crowns.whole.map((t) => t.id)).toEqual(["a"]);
    expect(b.crowns.gapped.map((t) => t.id)).toEqual(["b"]);
    for (const t of placed) {
      const top = Math.max(...CLOUD.map((p) => t.height + p.y + p.r * PUFF_FLAT));
      expect(top).toBeLessThanOrEqual(keepParts(t).band.bottom);
      expect(Math.min(...CLOUD.map((p) => t.height + p.y - p.r * PUFF_FLAT))).toBeGreaterThan(PLINTH.height + DOOR.height);
    }
  });

  it("S313-AC3: both unknown has the scaffold, the foot mist and the cloud", () => {
    const b = keepBatches(towerLayout([facts("a", null, null)]).placed);
    expect([b.unread.length, b.unsized.length, b.crowns.flat.length]).toEqual([1, 1, 1]);
  });

  it("S313-AC4: no two pairs of facts look the same, and each mark stands exactly for its unknown", () => {
    const pairs = [...SIZES, null].flatMap((s) => [...WALLS, null].map((w) => facts(`${s}-${w}`, s, w)));
    const placed = [towerLayout(pairs.slice(0, 32)).placed, towerLayout(pairs.slice(32)).placed].flat();
    expect(placed).toHaveLength(35);
    const b = keepBatches(placed);
    const looks = placed.map((t) => {
      const scaffold = b.unread.includes(t);
      const cloud = b.unsized.includes(t);
      expect(scaffold).toBe(t.id.endsWith("-null"));
      expect(cloud).toBe(t.id.startsWith("null-"));
      const battlements = merlons(keepParts(t).crown).length;
      if (scaffold) expect(battlements).toBe(0);
      return [t.height, t.look, battlements, scaffold, cloud].join("|");
    });
    expect(new Set(looks).size).toBe(35);
  });

  it("S313-AC5: a fact that arrives moves only its own part, in the same place", () => {
    const at = (s: string | null, w: string | null) => {
      const { placed } = towerLayout([facts("pip", s, w)]);
      const b = keepBatches(placed);
      return { spot: [placed[0].x, placed[0].z], height: placed[0].height, scaffold: b.unread.length, cloud: b.unsized.length, crown: crownKind(placed[0].look) };
    };
    const spot = at(null, null).spot;
    expect(at(null, null)).toEqual({ spot, height: 3, scaffold: 1, cloud: 1, crown: "scaffold" });
    expect(at("medium", null)).toEqual({ spot, height: 4, scaffold: 1, cloud: 0, crown: "scaffold" });
    expect(at("medium", "brick")).toEqual({ spot, height: 4, scaffold: 0, cloud: 0, crown: "whole" });
  });

  it("S313-AC6: the scaffold and the foot mist fit the 1.8 m footprint", () => {
    const [t] = towerLayout([facts("a", "small", null)]).placed;
    expect(t.side).toBe(1.8);
    expect(SCAFFOLD.half + SCAFFOLD.pole / 2).toBeLessThanOrEqual(t.side / 2 + 1e-9);
    for (const p of FOOT_MIST) expect(Math.max(Math.abs(p.x), Math.abs(p.z)) + p.r).toBeLessThanOrEqual(t.side / 2 + 1e-9);
  });

  it("S313-AC7: any town of 0 to 32 towers takes at most nine batches", () => {
    const pool = [...SIZES, null].flatMap((s) => [...WALLS, null].map((w) => facts(`${s}-${w}`, s, w)));
    let most = 0;
    for (let n = 0; n <= 32; n += 1) {
      const town = Array.from({ length: n }, (_, i) => ({ ...pool[(i * 11) % pool.length], id: `t${i}` }));
      const b = keepBatches(towerLayout(town).placed);
      expect(b.shafts).toHaveLength(n);
      most = Math.max(most, batchCount(b));
    }
    expect(most).toBe(9);
    expect(batchCount(keepBatches([]))).toBe(0);
  });

  it("S313-AC5: a tower whose wall word changes moves to the new crown batch", () => {
    const before = keepBatches(towerLayout([facts("pip", "medium", "granite")]).placed);
    const after = keepBatches(towerLayout([facts("pip", "medium", "rotted")]).placed);
    expect(before.crowns.whole.map((t) => t.id)).toEqual(["pip"]);
    expect(after.crowns.whole).toHaveLength(0);
    expect(after.crowns.broken.map((t) => t.id)).toEqual(["pip"]);
    expect(after.shafts[0].look).toBe("wallRotted");
  });
});
