import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LIGHTS } from "../dayLight";
import { courtyardPlan } from "../../places/courtyard/plan";
import { DOT, MERLON, onStone, placeSun, SHADOW, wallBlocks } from "./courtyardLook";

describe("S319-AC2: Aladdin's walls", () => {
  it("S319-AC2: the drawn wall is 29 pieces 6 m high, with stones on top and none afloat", () => {
    const blocks = wallBlocks();
    const pieces = blocks.filter((b) => b.y === 0);
    expect(pieces).toHaveLength(29);
    for (const p of pieces) expect(p.h).toBe(6);
    const stones = blocks.filter((b) => b.y !== 0);
    expect(stones).toHaveLength(29 * MERLON.count);
    for (const s of stones) {
      expect(s.y).toBe(courtyardPlan.wall.height);
      const r = s.x * Math.sin(s.angle) + s.z * Math.cos(s.angle); // out from the middle, square to its piece
      expect(r).toBeGreaterThan(54);
      expect(r + MERLON.d / 2).toBeLessThan(54.81);
    }
  });

  it("S319-AC2: cobbles and road sound of stone, the grass does not", () => {
    expect(onStone(0, 36)).toBe(true);
    expect(onStone(-46, 0)).toBe(true);
    expect(onStone(2, 80)).toBe(true);
    expect(onStone(5, 80)).toBe(false);
    expect(onStone(2, -80)).toBe(false);
    expect(onStone(Number.NaN, 0)).toBe(false);
  });
});

describe("S319-AC5: every fact as before", () => {
  const spot = () => ({ x: 0, y: 0, z: 0 });
  const rows = Object.values(LIGHTS);

  it("S319-AC5: the hour's light keeps its direction, its lamp 60 m off the hero", () => {
    for (const { at } of rows) {
      const target = spot();
      const lamp = spot();
      placeSun(-40, 77, at, target, lamp);
      const way = [lamp.x - target.x, lamp.y - target.y, lamp.z - target.z];
      expect(Math.hypot(...way)).toBeCloseTo(SHADOW.lamp, 9);
      const length = Math.hypot(...at);
      way.forEach((v, i) => expect(v / SHADOW.lamp).toBeCloseTo(at[i]! / length, 9));
      expect(Math.hypot(target.x + 40, target.y, target.z - 77)).toBeLessThan(DOT);
    }
  });

  it("S319-AC5: the shadow box moves only in whole dots, so shadow edges hold still", () => {
    const [ax, ay, az] = LIGHTS.day.at;
    const flat = Math.hypot(ax, az);
    const length = Math.hypot(ax, ay, az);
    const right = [az / flat, 0, -ax / flat];
    const up = [(-ax * ay) / (flat * length), flat / length, (-az * ay) / (flat * length)];
    for (const [x, z] of [[0, 0], [0.01, 0], [13.37, -51.2], [-90, 3.3]] as const) {
      const target = spot();
      placeSun(x, z, LIGHTS.day.at, target, spot());
      for (const axis of [right, up]) {
        const dots = (target.x * axis[0]! + target.y * axis[1]! + target.z * axis[2]!) / DOT;
        expect(Math.abs(dots - Math.round(dots))).toBeLessThan(1e-6);
      }
    }
  });

  it("S319-AC5: an unknown spot or light moves nothing", () => {
    const target = spot();
    const lamp = spot();
    placeSun(Number.NaN, 0, LIGHTS.day.at, target, lamp);
    placeSun(1, 1, [0, 0, 0], target, lamp);
    expect([target, lamp]).toEqual([spot(), spot()]);
  });
});

describe("S319-AC8: scenery is no fact", () => {
  it("S319-AC8: the scene and its shapes read no world answer, so no answer can change them", () => {
    const src = join(__dirname, "../..");
    for (const file of ["world/courtyard/CourtyardScene.tsx", "world/courtyard/courtyardLook.ts", "places/courtyard/plan.ts", "places/courtyard/trees.ts"]) {
      const imports = [...readFileSync(join(src, file), "utf8").matchAll(/from "([^"]+)"/g)].map((m) => m[1]!);
      expect(imports.length, file).toBeGreaterThan(0);
      for (const i of imports) expect(i, file).not.toMatch(/api\/|useWorld|worldLoad|townView|useMarks|useWhys/);
    }
  });
});
