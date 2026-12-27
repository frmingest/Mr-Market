import { describe, expect, it } from "vitest";
import { glbJson, glbTopNodes } from "../../engine/assets/glbJson";
import { MODEL_FILES } from "../../engine/assets/modelFiles";
import { COURTYARD_PLANTS, HILLS_AND_MOUNTAINS, plantClear, PLANT_RING } from "./trees";

describe("S319-AC3: country outside", () => {
  const far = (p: { x: number; z: number }) => Math.hypot(p.x, p.z);

  it("S319-AC3: hills stand at 125 to 135 m and mountains at 140 to 150 m, past where he can walk", () => {
    const hills = HILLS_AND_MOUNTAINS.filter((p) => p.node.startsWith("hills"));
    const mountains = HILLS_AND_MOUNTAINS.filter((p) => p.node.startsWith("mountain"));
    expect([hills.length, mountains.length]).toEqual([16, 14]);
    for (const [list, lo, hi] of [[hills, 125, 135], [mountains, 140, 150]] as const) {
      for (const p of list) {
        expect(far(p)).toBeGreaterThanOrEqual(lo - 0.02);
        expect(far(p)).toBeLessThanOrEqual(hi + 0.02);
      }
    }
  });

  it("S319-AC3: every node is in its file, and low plants grow only on open ground outside the wall", () => {
    for (const [group, list] of [["horizon", HILLS_AND_MOUNTAINS], ["plants", COURTYARD_PLANTS]] as const) {
      const nodes = glbTopNodes(glbJson(MODEL_FILES[group].file));
      for (const p of list) expect(nodes).toContain(p.node);
    }
    expect(COURTYARD_PLANTS).toHaveLength(120);
    for (const p of COURTYARD_PLANTS) {
      expect(far(p)).toBeGreaterThanOrEqual(PLANT_RING.inner - 0.02);
      expect(far(p)).toBeLessThanOrEqual(PLANT_RING.outer + 0.02);
      expect(plantClear(p.x, p.z)).toBe(true);
      expect(p.solid).toBeUndefined();
    }
  });

  it("S319-AC3: every load is the same", async () => {
    const again = await import("./trees?again" as string);
    expect(again.HILLS_AND_MOUNTAINS).toEqual(HILLS_AND_MOUNTAINS);
    expect(again.COURTYARD_PLANTS).toEqual(COURTYARD_PLANTS);
  });
});
