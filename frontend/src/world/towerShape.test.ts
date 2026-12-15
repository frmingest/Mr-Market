import { describe, expect, it } from "vitest";
import { type PlacedTower, towerLayout } from "./towerLayout";
import { FOG_HEIGHT, SIZE_HEIGHTS, type SizeWord, type TowerFacts, WALL_LOOKS, type WallWord } from "./towerLooks";
import { BAND, batchCount, crownKind, DOOR, keepBatches, keepParts, MERLON, merlons, PLINTH, SHAFT_SIDE } from "./towerShape";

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

  it("S307-AC3: a fog tower has no keep parts and stays the 1.8 m, 3 m haze", () => {
    const layout = towerLayout([facts("a", null, "granite"), facts("b", "great", null), facts("c", "made_up", "granite"), facts("d", null, null)]);
    for (const t of layout.placed) {
      expect(t.fog).toBe(true);
      expect(keepParts(t)).toBeNull();
      expect(crownKind(t.look)).toBeNull();
      expect(t.side).toBe(1.8);
      expect(t.height).toBe(FOG_HEIGHT);
    }
    expect(keepBatches(layout.placed).haze).toHaveLength(4);
    expect(keepBatches(layout.placed).shafts).toHaveLength(0);
  });

  it("S307-AC4: any town of 0 to 32 towers groups into at most seven batches", () => {
    const pool = [...SIZES.flatMap((s) => WALLS.map((w) => facts(`${s}-${w}`, s, w))), facts("fog1", null, null), facts("fog2", "tiny", null)];
    for (let n = 0; n <= 32; n += 1) {
      const town = Array.from({ length: n }, (_, i) => ({ ...pool[(i * 7) % pool.length], id: `t${i}` }));
      const b = keepBatches(towerLayout(town).placed);
      expect(batchCount(b)).toBeLessThanOrEqual(7);
      expect(b.shafts.length + b.haze.length).toBe(n);
    }
    expect(batchCount(keepBatches(everyKeep().concat(towerLayout([facts("f", null, null)]).placed)))).toBe(7);
    expect(batchCount(keepBatches([]))).toBe(0);
  });

  it("S307-AC4: a tower whose wall word changes moves to the new crown batch", () => {
    const before = keepBatches(towerLayout([facts("pip", "medium", "granite")]).placed);
    const after = keepBatches(towerLayout([facts("pip", "medium", "rotted")]).placed);
    expect(before.crowns.whole.map((t) => t.id)).toEqual(["pip"]);
    expect(after.crowns.whole).toHaveLength(0);
    expect(after.crowns.broken.map((t) => t.id)).toEqual(["pip"]);
    expect(after.shafts[0].look).toBe("wallRotted");
  });
});
