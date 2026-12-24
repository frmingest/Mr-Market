// A broken crown leans (S308-AC3, plan decision 4).
import { describe, expect, it } from "vitest";
import { crownGeometry } from "./Towers";
import { towerLayout } from "./towerLayout";
import { SIZE_HEIGHTS, type SizeWord } from "./towerLooks";
import { BAND, CROWN_KINDS, CROWN_LEAN_DEG, crownLean, keepParts, MERLON } from "./towerShape";

const SIZES = Object.keys(SIZE_HEIGHTS) as SizeWord[];

describe("crown lean", () => {
  it("S308-AC3: a broken crown leans 8 degrees, west high; whole, gapped and flat are level", () => {
    expect(CROWN_LEAN_DEG).toEqual({ whole: 0, gapped: 0, broken: 8, flat: 0, scaffold: 0 });
    const broken = crownLean("broken");
    expect(broken.angle).toBeCloseTo((8 * Math.PI) / 180, 12);
    expect(broken.topX).toBeLessThan(0); // the highest corner is on the west side
    for (const k of ["whole", "gapped", "flat"] as const) {
      expect(crownLean(k)).toMatchObject({ angle: 0, dx: 0, dy: 0 });
    }
  });

  it("S308-AC3: a leaned crown's top is the size height for every size", () => {
    expect(crownLean("broken").maxY).toBeCloseTo(BAND.height + MERLON.height, 6);
    for (const size of SIZES) {
      const [t] = towerLayout([{ id: size, size: { value: size }, wall: { value: "rotted" } }]).placed;
      const k = keepParts(t)!;
      expect(k.crown).toBe("broken");
      expect(k.band.bottom + crownLean("broken").maxY).toBeCloseTo(SIZE_HEIGHTS[size], 6);
    }
  });

  it("S308-AC3: every leaned part stays inside the 1.6 m footprint, and the built crown matches the maths", () => {
    for (const kind of CROWN_KINDS) {
      const lean = crownLean(kind);
      expect(lean.minX).toBeGreaterThanOrEqual(-0.8);
      expect(lean.maxX).toBeLessThanOrEqual(0.8);
      const g = crownGeometry(kind);
      g.computeBoundingBox();
      const box = g.boundingBox!;
      expect(box.min.x).toBeCloseTo(lean.minX, 5);
      expect(box.max.x).toBeCloseTo(lean.maxX, 5);
      expect(box.max.y).toBeCloseTo(lean.maxY, 5);
      expect(box.min.z).toBeGreaterThanOrEqual(-0.8);
      expect(box.max.z).toBeLessThanOrEqual(0.8);
      g.dispose();
    }
  });

  it("S308-AC3: the leaned crown dips on the east side, so the tilt shows from the south", () => {
    const g = crownGeometry("broken");
    const pos = g.getAttribute("position");
    let westLow = Infinity;
    let eastLow = Infinity;
    for (let i = 0; i < pos.count; i += 1) {
      if (pos.getX(i) < -0.5) westLow = Math.min(westLow, pos.getY(i));
      if (pos.getX(i) > 0.5) eastLow = Math.min(eastLow, pos.getY(i));
    }
    expect(westLow - eastLow).toBeGreaterThan(0.15); // 1.5 m band at 8 degrees: about 0.21 m
    g.dispose();
  });
});
