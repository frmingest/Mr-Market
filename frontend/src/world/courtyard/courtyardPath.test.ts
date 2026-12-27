import { describe, expect, it } from "vitest";
import { advanceMover, drawnPose, newMover, placeMover } from "../../engine/move/mover";
import { CHECK_MS, COURTYARD_ROUND, speedRoute, type RouteStep } from "../../engine/perf/speedCheck";
import { courtyardPlan, courtyardSolids, courtyardSpots } from "../../places/courtyard/plan";
import { COURTYARD } from "../useTownPlace";

describe("S319-AC14: the courtyard's own speed path", () => {
  it("S312-AC10: the courtyard is checked along its own path", () => {
    expect(COURTYARD.round).toBe(COURTYARD_ROUND);
  });
  it("S319-AC14, S312-AC10: two rounds fill the 30 s, out and back", () => {
    expect(COURTYARD_ROUND.reduce((sum, l) => sum + l.s, 0) * 2).toBe(CHECK_MS / 1000);
  });
  it("S319-AC14, S312-AC10: from the arrival it walks out of the gate onto the village road and comes back, stopped by nothing", () => {
    const m = newMover(0, 0);
    placeMover(m, courtyardSpots.arrival.x, courtyardSpots.arrival.z);
    const at = drawnPose(m, { x: 0, y: 0, z: 0, heading: 0 });
    const route: RouteStep = { x: 0, z: 0, yaw: 0 };
    let furthest = 0;
    for (let ms = 0; ms < CHECK_MS; ms += 50) {
      speedRoute(ms, false, route, COURTYARD_ROUND);
      advanceMover(m, route.x, route.z, 0.05, courtyardSolids);
      drawnPose(m, at);
      furthest = Math.max(furthest, at.z);
    }
    expect(furthest).toBeGreaterThan(courtyardPlan.wall.radius + 20);
    expect(furthest).toBeLessThanOrEqual(courtyardPlan.road.to);
    expect(Math.hypot(at.x - courtyardSpots.arrival.x, at.z - courtyardSpots.arrival.z)).toBeLessThan(1);
  });
});
