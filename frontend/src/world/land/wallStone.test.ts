// S103-AC4: the wall stone's rule (S103 plan decisions 7 and 8).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WALL_LOOKS } from "../towerLooks";
import { merlons } from "../towerShape";
import { PLANK_PROUD, STONE, stoneKey, stoneParts, WALL_ORDER, wallStone } from "./wallStone";

const UNKNOWN = [null, undefined, "unsurveyed", "unknown", "", "marble", "Basalt", "constructor", "toString"];
const parts = (word: string | null | undefined) => stoneParts(wallStone(word));
const courses = (word: string | null) => parts(word).filter((p) => p.id.startsWith("course-"));

describe("S103 wall stone", () => {
  it("S103-AC4: every wall word, null and an unknown word", () => {
    expect(wallStone("basalt")).toEqual({ kind: "ladder", rung: 0 });
    expect(wallStone("granite")).toEqual({ kind: "ladder", rung: 1 });
    expect(wallStone("brick")).toEqual({ kind: "ladder", rung: 2 });
    expect(wallStone("timber")).toEqual({ kind: "ladder", rung: 3 });
    expect(wallStone("rotted")).toEqual({ kind: "ladder", rung: 4 });
    expect(wallStone("not_applicable")).toEqual({ kind: "bare" });
    for (const word of UNKNOWN) expect(wallStone(word), String(word)).toEqual({ kind: "haze" });
  });

  it("S103-AC4: a known wall has five courses, from the top basalt, granite, brick, timber, rotted", () => {
    for (const word of WALL_ORDER) {
      const c = courses(word);
      expect(c.map((p) => p.id)).toEqual(WALL_ORDER.map((w) => `course-${w}`));
      expect(c.map((p) => p.colour)).toEqual(["wallBasalt", "wallGranite", "wallBrick", "wallTimber", "wallRotted"]);
      for (let i = 1; i < c.length; i += 1) expect(c[i]!.at[1] + c[i]!.size[1] / 2).toBeCloseTo(c[i - 1]!.at[1] - c[i - 1]!.size[1] / 2, 9);
      expect(c[4]!.at[1] - c[4]!.size[1] / 2).toBeCloseTo(0, 9);
      expect(c[0]!.at[1] + c[0]!.size[1] / 2).toBeCloseTo(STONE.height, 9);
      for (const p of c) expect([p.size[0], p.size[2]]).toEqual([1.2, 0.8]);
    }
  });

  it("S103-AC4: one plank sticks out 0.5 m at the company's own course, and nowhere else", () => {
    WALL_ORDER.forEach((word, rung) => {
      const planks = parts(word).filter((p) => p.id === "plank");
      expect(planks).toHaveLength(1);
      const plank = planks[0]!;
      const own = courses(word)[rung]!;
      expect(plank.at[1]).toBe(own.at[1]);
      expect(plank.size[1]).toBeLessThan(own.size[1]);
      expect(plank.at[0] + plank.size[0] / 2).toBeCloseTo(STONE.width / 2 + PLANK_PROUD, 9);
      expect(PLANK_PROUD).toBe(0.5);
    });
  });

  it("S103-AC4: the stone is crowned by the tower's battlements", () => {
    const top = parts("granite").filter((p) => p.id.startsWith("merlon-"));
    expect(top).toHaveLength(merlons("whole").length);
    for (const m of top) {
      expect(m.at[1] - m.size[1] / 2).toBeCloseTo(STONE.height, 9);
      expect(Math.abs(m.at[0]) + m.size[0] / 2).toBeCloseTo(m.at[0] === 0 ? m.size[0] / 2 : STONE.width / 2, 9);
      expect(Math.abs(m.at[2]) + m.size[2] / 2).toBeLessThanOrEqual(STONE.depth / 2 + 1e-9);
    }
  });

  it("S103-AC4: an unknown wall is one stone in haze: no course, no plank, no crown, no wall colour", () => {
    for (const word of UNKNOWN) {
      expect(parts(word), String(word)).toEqual([{ id: "haze", size: [1.2, 1.5, 0.8], at: [0, 0.75, 0], colour: "fog", haze: true }]);
    }
  });

  it("S103-AC4: a fund's is one bare stone, no courses and no plank", () => {
    expect(parts("not_applicable")).toEqual([{ id: "bare", size: [1.2, 1.5, 0.8], at: [0, 0.75, 0], colour: WALL_LOOKS.not_applicable, haze: false }]);
  });

  it("S103-AC4: the batch's key changes with the company and with the word", () => {
    expect(stoneKey("a", "brick")).not.toBe(stoneKey("a", "timber"));
    expect(stoneKey("a", "brick")).not.toBe(stoneKey("b", "brick"));
    expect(stoneKey("a", null)).not.toBe(stoneKey("a", "brick"));
  });

  it("S103-AC4: the order is the server's", () => {
    const src = readFileSync(new URL("../../../../backend/app/engine/tables/world_rules_v1.py", import.meta.url), "utf8");
    const tuple = /^WALL_TIERS[^=]*=\s*\(([^)]*)\)/m.exec(src);
    expect(tuple, "WALL_TIERS not found").not.toBeNull();
    expect([...tuple![1]!.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual([...WALL_ORDER]);
  });
});
