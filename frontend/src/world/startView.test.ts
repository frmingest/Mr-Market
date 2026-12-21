// The start view adds no tower draw (S308-AC4). Pure: no three, no page.
import { describe, expect, it } from "vitest";
import { towerLayout } from "./towerLayout";
import { WALL_LOOKS } from "./towerLooks";
import { batchCount, keepBatches } from "./towerShape";

describe("start view", () => {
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
