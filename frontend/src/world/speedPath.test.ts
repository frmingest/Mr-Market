import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rotateWish } from "../engine/move/input";
import { advanceMover, newMover, topSpeed } from "../engine/move/mover";
import { CHECK_MS, speedRoute } from "../engine/perf/speedCheck";
import { dressingBoxes, MARKET_CLEAR } from "../places/practice-yard/dressing";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { towerLayout } from "./towerLayout";

const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];

/** Walks the check as SpeedRunner and Walker do: the route, turned back by the view, then turned by the view again. */
function walk(still: boolean) {
  const c = yardPlan.cart;
  const boxes = [...yardBoxes(yardPlan), ...towerLayout(sample.towers).boxes, ...dressingBoxes(), { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 }, ...MARKET_CLEAR];
  const m = newMover(yardPlan.spawn.x, yardPlan.spawn.z);
  const route = { x: 0, z: 0, yaw: 0 };
  let metres = 0;
  let farthest = { x: 0, z: 0 };
  for (let i = 0; i < (CHECK_MS / 1000) * 60; i++) {
    speedRoute((i * 1000) / 60 + 1, still, route);
    const yaw = route.yaw;
    rotateWish(route, -yaw);
    rotateWish(route, yaw);
    const { x, z } = m;
    advanceMover(m, route.x, route.z, 1 / 60, boxes, topSpeed(false), false, false);
    metres += Math.hypot(m.x - x, m.z - z);
    farthest = { x: Math.max(farthest.x, Math.abs(m.x)), z: Math.min(farthest.z, m.z) };
  }
  return { m, metres, farthest };
}

describe("the speed check's walk in the yard", () => {
  it("S312-AC10: nothing stands in its way, and it ends at the start", () => {
    const { m, metres, farthest } = walk(false);
    expect(metres).toBeGreaterThan(6 * 30 * 0.99);
    expect(m.x).toBeCloseTo(yardPlan.spawn.x, 0);
    expect(m.z).toBeCloseTo(yardPlan.spawn.z, 0);
    expect(farthest.x).toBeCloseTo(6, 0);
    expect(farthest.z).toBeCloseTo(-2, 0);
  });

  it("S312-AC8: the walk is the same with the view still", () => {
    const [turning, still] = [walk(false), walk(true)];
    expect(still.m.x).toBeCloseTo(turning.m.x, 6);
    expect(still.m.z).toBeCloseTo(turning.m.z, 6);
    expect(still.metres).toBeCloseTo(turning.metres, 6);
  });
});
