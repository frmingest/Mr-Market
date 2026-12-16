// The start view frames the town (S308-AC1, plan decision 2): the camera maths from engine/camera, the yard and tower
// places from world/ and places/. Pure: no three, no page.
import { describe, expect, it } from "vitest";
import { frameShare } from "../engine/camera/cameraFit";
import { newView } from "../engine/camera/view";
import { yardPlan } from "../places/practice-yard/plan";
import { FOV } from "./CameraRig";
import { FIRST_ROW_Z, PER_ROW, PITCH_X, PITCH_Z, ROWS, towerLayout } from "./towerLayout";
import { SIZE_HEIGHTS, WALL_LOOKS } from "./towerLooks";
import { batchCount, keepBatches } from "./towerShape";

const round = (n: number): number => Math.round(n * 1000) / 1000;

describe("start view", () => {
  it("S308-AC1: at the start view a 6 m front-row keep is in frame foot to top, and the hero's feet are mid-frame", () => {
    const spawn = { x: yardPlan.spawn.x, z: yardPlan.spawn.z };
    // The front row is S302's fourth row; the place nearest the spawn's line is the fifth of eight (x 1.4 m).
    const row = round(FIRST_ROW_Z + (ROWS - 1) * PITCH_Z);
    const x = round(-((PER_ROW - 1) * PITCH_X) / 2 + 4 * PITCH_X);
    expect([x, row]).toEqual([1.4, -8.6]);
    for (const [w, h] of [
      [1440, 900],
      [390, 844],
    ]) {
      const v = newView(w / h);
      const foot = frameShare(w / h, FOV, v, spawn, { x, y: 0, z: row })!;
      const top = frameShare(w / h, FOV, v, spawn, { x, y: SIZE_HEIGHTS.great, z: row })!;
      for (const p of [foot, top]) {
        expect(p.y, `${w}x${h}`).toBeGreaterThanOrEqual(0.02);
        expect(p.y, `${w}x${h}`).toBeLessThanOrEqual(0.98);
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(1);
      }
      const hero = frameShare(w / h, FOV, v, spawn, { x: spawn.x, y: 0, z: spawn.z })!;
      expect(hero.x).toBeCloseTo(0.5, 9);
      expect(hero.y).toBeCloseTo(0.5, 9);
    }
  });

  it("S308-AC4: the start view adds no tower draw: a full town of every look still takes at most seven", () => {
    const walls = Object.keys(WALL_LOOKS);
    const town = Array.from({ length: 32 }, (_, i) => ({
      id: `t${i}`,
      size: { value: i % 7 === 0 ? null : "great" },
      wall: { value: walls[i % walls.length] },
    }));
    const { placed } = towerLayout(town);
    expect(placed).toHaveLength(32);
    expect(batchCount(keepBatches(placed))).toBeLessThanOrEqual(7);
  });
});
