// The fog haze thins toward its top (S308-AC2, plan decision 3).
import { describe, expect, it } from "vitest";
import { hazeGeometry } from "./Towers";
import { towerLayout } from "./towerLayout";
import { FOG_HEIGHT } from "./towerLooks";
import { HAZE_FOOT_ALPHA, HAZE_TOP_ALPHA, hazeAlpha, keepParts } from "./towerShape";

describe("fog haze", () => {
  it("S308-AC2: haze is 0.55 at the ground and 0.15 at the top, evenly between", () => {
    expect([HAZE_FOOT_ALPHA, HAZE_TOP_ALPHA]).toEqual([0.55, 0.15]);
    expect(hazeAlpha(0)).toBe(0.55);
    expect(hazeAlpha(1)).toBe(0.15);
    expect(hazeAlpha(0.5)).toBe(0.35);
    expect(hazeAlpha(0.25)).toBe(0.45);
  });

  it("S308-AC2: out-of-range shares clamp; a bad share counts as the ground", () => {
    expect(hazeAlpha(-1)).toBe(0.55);
    expect(hazeAlpha(2)).toBe(0.15);
    expect(hazeAlpha(NaN)).toBe(0.55);
  });

  it("S308-AC2: the haze geometry carries a four-wide colour that follows it, white so the fog colour shows", () => {
    const g = hazeGeometry();
    const pos = g.getAttribute("position");
    const col = g.getAttribute("color");
    expect(col.itemSize).toBe(4);
    let foot = 0;
    let top = 0;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      expect([col.getX(i), col.getY(i), col.getZ(i)]).toEqual([1, 1, 1]);
      expect(col.getW(i)).toBeCloseTo(hazeAlpha(y), 6);
      if (y === 0) foot += 1;
      if (y === 1) top += 1;
    }
    expect(foot).toBeGreaterThan(0);
    expect(top).toBeGreaterThan(0);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.toArray()).toEqual([-0.5, 0, -0.5]);
    expect(g.boundingBox!.max.toArray()).toEqual([0.5, 1, 0.5]);
    g.dispose();
  });

  it("S308-AC2: a fog tower keeps its 1.8 m footprint, 3 m height and collider, and is still never a keep", () => {
    const fog = { id: "f", size: { value: null, reason: "no size" }, wall: { value: "granite" } };
    const { placed, boxes } = towerLayout([fog]);
    expect(placed[0]).toMatchObject({ fog: true, look: "fog", height: FOG_HEIGHT, side: 1.8 });
    expect(FOG_HEIGHT).toBe(3);
    expect(boxes[0].maxX - boxes[0].minX).toBeCloseTo(1.8, 9);
    expect(keepParts(placed[0])).toBeNull();
  });
});
