// S111-AC13: the storm bell: where it stands, what it is made of, and how the plate names it.
import { describe, expect, it } from "vitest";
import { stormWords } from "../data/words/storm";
import { plateButton } from "../hud/knockPlateLogic";
import { dressingBoxes, GROUND_SCATTER } from "../places/practice-yard/dressing";
import { peopleBoxes } from "../places/practice-yard/people";
import { yardPlan, yardSpots } from "../places/practice-yard/plan";
import type { Box } from "../engine/move/mover";
import { bellParts, bellShape } from "./bellParts";
import { yardBoxes } from "./colliders";
import { knockables, nearestKnockable, standingThings, townThings } from "./knockables";
import { joinShapes } from "./libraryParts";
import { REACH } from "./nearestTower";
import { insideId } from "./useNear";
import { solidGeometry } from "./YardBuildings";
import { CAPACITY, towerLayout } from "./towerLayout";
import { PATH } from "./yardLook";

const BELL_SHAPE = bellShape(yardSpots.bell);
const { bell: BELL } = townThings(yardSpots);

const rect = (c: { x: number; z: number; w: number; d: number }): Box => ({ minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 });
const gap = (a: Box, b: Box) => Math.hypot(Math.max(b.minX - a.maxX, a.minX - b.maxX, 0), Math.max(b.minZ - a.maxZ, a.minZ - b.maxZ, 0));
const FOOT = rect(yardPlan.bell);

describe("S111-AC13: the bell and its plate", () => {
  it("S111-AC13: one fixed place, right of the path behind the cart, 1.2 by 0.8 m", () => {
    expect(yardPlan.bell).toEqual({ x: 4.4, z: 3, w: 1.2, d: 0.8 });
    expect(BELL_SHAPE.boxes).toEqual([FOOT]);
    expect(FOOT.minX).toBeGreaterThan(PATH.halfWidth + PATH.edge);
  });

  it("S111-AC13: clear of everything solid by at least 1 m", () => {
    const towers = towerLayout(Array.from({ length: CAPACITY }, (_, i) => ({ id: `t${i}`, size: { value: null }, wall: { value: "unsurveyed" } })));
    const s = yardPlan.marketStalls;
    const stalls = s.rows.flatMap((z) => Array.from({ length: s.perRow }, (_, i) => rect({ x: s.first + s.step * i, z, w: s.w, d: s.d })));
    const solid = [...yardBoxes(yardPlan), ...towers.boxes, ...stalls, ...dressingBoxes(), ...peopleBoxes(yardSpots.people, true), rect(yardPlan.cart), rect(yardPlan.market), rect(yardPlan.library)];
    for (const o of solid) expect(gap(FOOT, o), JSON.stringify(o)).toBeGreaterThanOrEqual(1);
  });

  it("S111-AC13: no grass tuft stands in it", () => {
    for (const t of GROUND_SCATTER) expect(gap(FOOT, { minX: t.x, maxX: t.x, minZ: t.z, maxZ: t.z }), `${t.x}, ${t.z}`).toBeGreaterThanOrEqual(0.4);
  });

  it("S111-AC13: made of plain shapes, inside its footprint, about 200 triangles, the same in every town", () => {
    const parts = bellParts(yardSpots.bell);
    expect(bellParts(yardSpots.bell)).toEqual(parts);
    for (const { size: [w, , d], at: [x, y, z] } of parts) {
      expect(x - w / 2).toBeGreaterThanOrEqual(FOOT.minX - 1e-9);
      expect(x + w / 2).toBeLessThanOrEqual(FOOT.maxX + 1e-9);
      expect(z - d / 2).toBeGreaterThanOrEqual(FOOT.minZ - 1e-9);
      expect(z + d / 2).toBeLessThanOrEqual(FOOT.maxZ + 1e-9);
      expect(y).toBeGreaterThanOrEqual(0);
    }
    const g = solidGeometry(parts)!;
    const triangles = g.getAttribute("position").count / 3;
    expect(triangles).toBeGreaterThan(150);
    expect(triangles).toBeLessThanOrEqual(260);
    expect(g.getAttribute("color").count).toBe(g.getAttribute("position").count);
  });

  it("S111-AC13: it joins the yard's one solid piece, alone in the practice town", () => {
    expect(joinShapes([null, null, BELL_SHAPE])!.solid).toEqual(BELL_SHAPE.solid);
  });

  it("S111-AC13: within reach he stands by it, and pressing opens it", () => {
    const things = standingThings(yardSpots, { market: false, library: false, people: false, bell: true });
    expect(things).toEqual([BELL]);
    const all = knockables([], things);
    const south = FOOT.maxZ;
    expect(nearestKnockable({ x: 4.4, z: south + REACH - 0.01 }, all)?.id).toBe("bell");
    expect(nearestKnockable({ x: 4.4, z: south + REACH + 0.01 }, all)).toBeNull();
    expect(nearestKnockable(yardPlan.spawn, all)).toBeNull();
    expect(insideId(BELL)).toBe("bell");
  });

  it('S111-AC13: the plate says "Storm bell" and "Ring it (K)", on a phone "Ring it"', () => {
    expect(BELL.name).toBe("Storm bell");
    expect(stormWords.name).toBe("Storm bell");
    expect(plateButton("bell", BELL.name, false)).toEqual({ label: "Ring it (K)", spoken: "Ring the Storm bell" });
    expect(plateButton("bell", BELL.name, true).label).toBe("Ring it");
  });
});
