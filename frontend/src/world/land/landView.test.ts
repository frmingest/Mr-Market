// S103-AC14: at arrival the whole keep, the stone and the cart are in view at the three screens (S103 plan decision 5).
import { describe, expect, it } from "vitest";
import { inView } from "../../engine/camera/inView";
import { newView, resetView } from "../../engine/camera/view";
import type { Vec3 } from "../../engine/camera/cameraFit";
import { LAND_PLANTS, LAND_STALL, STALL_TOWER } from "../../places/holding-land/dressing";
import { landPlan } from "../../places/holding-land/plan";
import { STALL_GOODS } from "../../places/practice-yard/dressing";
import { PIP_ID } from "../../places/practice-yard/fourDays";
import { cartParts } from "../cartParts";
import { FOG_FOOTPRINT, FOOTPRINT } from "../towerLayout";
import { FOG_HEIGHT, SIZE_HEIGHTS } from "../towerLooks";
import { stoneParts, WALL_ORDER, wallStone } from "./wallStone";

const SCREENS = [
  [1440, 900],
  [390, 844],
  [360, 640],
] as const;
/** S104's pole on a tower's top, metres before the keep's scale (S104 plan decision 10). */
const POLE = 0.9;

function box(x: number, z: number, hx: number, hz: number, y0: number, y1: number): Vec3[] {
  return [-hx, hx].flatMap((dx) => [-hz, hz].flatMap((dz) => [y0, y1].map((y) => ({ x: x + dx, y, z: z + dz }))));
}

const keep = (height: number, side: number): Vec3[] => {
  const s = landPlan.keep.scale;
  return box(landPlan.keep.x, landPlan.keep.z, (side * s) / 2, (side * s) / 2, 0, (height + POLE) * s);
};

/** The drawn stone's corners for a word. */
const stone = (word: string | null): Vec3[] =>
  stoneParts(wallStone(word)).flatMap((p) =>
    box(landPlan.stone.x + p.at[0], landPlan.stone.z + p.at[2], p.size[0] / 2, p.size[2] / 2, p.at[1] - p.size[1] / 2, p.at[1] + p.size[1] / 2),
  );

/** Everything the cart and Mr Market draw, for every look. A flat disc is bounded by its rim; a turned or round part by
 * its longest reach. */
const cart: Vec3[] = (["gloomy", "glum", "cheery", "giddy", "masked", "asleep", "empty", "unreachable"] as const).flatMap((look) =>
  cartParts(look).flatMap((p) => {
    const [a, b, c] = p.size;
    const [x, z] = [landPlan.cart.x + p.at[0], landPlan.cart.z + p.at[2]];
    const flat = p.turn.every((t) => t === 0);
    if (p.shape === "cylinder" && flat) {
      return Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).flatMap((t) =>
        [-b / 2, b / 2].map((dy) => ({ x: x + a * Math.cos(t), y: p.at[1] + dy, z: z + a * Math.sin(t) })),
      );
    }
    const r = p.shape === "sphere" ? a : p.shape === "cylinder" ? Math.hypot(a, b / 2) : Math.hypot(a, b, c) / 2;
    const [hx, hy, hz] = p.shape === "box" && flat ? [a / 2, b / 2, c / 2] : [r, r, r];
    return box(x, z, hx, hz, p.at[1] - hy, p.at[1] + hy);
  }),
);

const arrival = (aspect: number) => resetView(newView(), aspect, landPlan.startPitch);

describe("S103 arrival view", () => {
  it("S103-AC14: all in view at three screens, for every size", () => {
    for (const [w, h] of SCREENS) {
      const aspect = w / h;
      const sees = (points: readonly Vec3[]) => inView(points, landPlan.spawn, arrival(aspect), aspect);
      for (const [size, height] of Object.entries(SIZE_HEIGHTS)) expect(sees(keep(height, FOOTPRINT)), `${size} keep at ${w}x${h}`).toBe(true);
      expect(sees(keep(FOG_HEIGHT, FOG_FOOTPRINT)), `unknown keep at ${w}x${h}`).toBe(true);
      for (const word of [...WALL_ORDER, "not_applicable", null]) expect(sees(stone(word)), `${word} stone at ${w}x${h}`).toBe(true);
      expect(sees(cart), `cart at ${w}x${h}`).toBe(true);
    }
  });

  it("S103-AC14: the yard's 0.45 rad tilt would cut a great keep's top off on a desktop", () => {
    const aspect = 1440 / 900;
    expect(inView(keep(SIZE_HEIGHTS.great, FOOTPRINT), landPlan.spawn, resetView(newView(), aspect), aspect)).toBe(false);
  });

  it("S103-AC14: at arrival no flag stands behind the stone or the cart, where it would read as part of them", () => {
    for (const [w, h] of SCREENS) {
      // The camera stands south of the spawn on its own line, so a piece is hidden when its bearing is inside theirs.
      const from = landPlan.spawn.z + arrival(w / h).distance * Math.cos(landPlan.startPitch);
      const bearing = (p: { x: number; z: number }) => p.x / (from - p.z);
      const flags = LAND_PLANTS.filter((p) => p.node.startsWith("flag"));
      expect(flags).toHaveLength(2);
      for (const thing of [stone("brick"), stone(null), cart]) {
        const across = thing.map(bearing);
        for (const f of flags) {
          const [a, b] = [bearing({ x: f.x - 0.6, z: f.z }), bearing({ x: f.x + 0.6, z: f.z })];
          expect(b < Math.min(...across) || a > Math.max(...across), `${f.node} at ${w}x${h}`).toBe(true);
        }
      }
    }
  });

  it("S103-AC14: stall only on Pip's, the same Pip as the yard's, with goods and no money", () => {
    expect(STALL_TOWER).toBe(PIP_ID);
    for (const p of LAND_STALL) expect(STALL_GOODS, p.node).toContain(p.node);
  });
});
