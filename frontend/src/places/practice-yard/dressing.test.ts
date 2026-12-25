// S303-AC3 and S303-AC6 (and, from T4, AC4 and AC5): the dressing plan against the files and the yard.
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { glbJson, glbNodeBox } from "../../engine/assets/glbJson";
import { MODEL_FILES } from "../../engine/assets/modelFiles";
import { DRESSING, HORIZON, STALL, STALL_GOODS, WALL_OUTER, type DressingPiece } from "./dressing";

const boxOf = (p: DressingPiece) => {
  const b = glbNodeBox(glbJson(MODEL_FILES[p.group].file), p.node);
  if (!b) throw new Error(`${p.node} is not in ${MODEL_FILES[p.group].file}`);
  return { w: b.w * p.scale, h: (b.h + Math.min(0, b.minY)) * p.scale, d: b.d * p.scale };
};
/** Half the widest reach of the piece at any turn. */
const reach = (p: DressingPiece) => {
  const b = boxOf(p);
  return Math.hypot(b.w, b.d) / 2;
};

describe("S303-AC3: a horizon all round", () => {
  it("S303-AC3: every horizon piece is a node in the horizon file", () => {
    for (const p of HORIZON) expect(glbNodeBox(glbJson(MODEL_FILES.horizon.file), p.node), p.node).not.toBeNull();
  });
  it("S303-AC3: every horizon piece stands at least 22 m from the centre, wholly outside the wall", () => {
    for (const p of HORIZON) {
      expect(Math.hypot(p.x, p.z), `${p.node} at ${p.x}, ${p.z}`).toBeGreaterThanOrEqual(22);
      expect(Math.max(Math.abs(p.x), Math.abs(p.z)) - reach(p), `${p.node} at ${p.x}, ${p.z}`).toBeGreaterThanOrEqual(WALL_OUTER);
    }
  });
  it("S303-AC3: all four sides have hills or trees and mountains", () => {
    const sides = {
      north: HORIZON.filter((p) => p.z < -WALL_OUTER),
      south: HORIZON.filter((p) => p.z > WALL_OUTER),
      west: HORIZON.filter((p) => p.x < -WALL_OUTER),
      east: HORIZON.filter((p) => p.x > WALL_OUTER),
    };
    for (const [side, pieces] of Object.entries(sides)) {
      expect(pieces.some((p) => p.node.startsWith("mountain")), `${side} has a mountain`).toBe(true);
      expect(pieces.some((p) => /^(hills|trees)/.test(p.node)), `${side} has hills or trees`).toBe(true);
    }
  });
  it("S303-AC3: no horizon piece is solid; nothing beyond the wall needs a collider", () => {
    for (const p of HORIZON) expect(p.solid).toBeUndefined();
  });
  it("S303-AC3: no fog or haze is added to the scene (fog means unknown)", () => {
    const world = resolve(__dirname, "../../world");
    for (const f of readdirSync(world).filter((n) => n.endsWith(".tsx"))) {
      const src = readFileSync(join(world, f), "utf8");
      expect(src, f).not.toMatch(/<fog\b|<fogExp2\b|new Fog(Exp2)?\(|\.fog\s*=/);
    }
  });
});

describe("S303-AC6: dressing carries no fact", () => {
  it("S303-AC6: the plan imports only the model registry, the mover's box type and the yard plan, never the world answer", () => {
    const src = readFileSync(resolve(__dirname, "dressing.ts"), "utf8");
    const imports = [...src.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
    expect(imports.sort()).toEqual(["../../engine/assets/modelFiles", "../../engine/move/mover", "./people", "./plan"]);
  });
  it("S303-AC6: the list is fixed data, frozen, with finite numbers", () => {
    expect(Object.isFrozen(DRESSING)).toBe(true);
    for (const p of DRESSING) for (const n of [p.x, p.y, p.z, p.turn, p.scale]) expect(Number.isFinite(n)).toBe(true);
  });
});

describe("S303-AC5: the stall shows goods, not money", () => {
  it("S303-AC5: the stall corner has pieces, and every one is a node of the stall file on the goods list", () => {
    expect(STALL.length).toBeGreaterThan(0);
    for (const p of DRESSING.filter((d) => d.group === "stall")) {
      expect(STALL_GOODS, p.node).toContain(p.node);
      expect(glbNodeBox(glbJson(MODEL_FILES.stall.file), p.node), p.node).not.toBeNull();
    }
  });
  it("S303-AC5: no coin, bar, scale or key is on the goods list, though the file holds them", () => {
    for (const n of STALL_GOODS) expect(n).not.toMatch(/coin|gold|silver|_bars|scale|key|chest|box_small_decorated/i);
    const nodes = (glbJson(MODEL_FILES.stall.file).nodes ?? []).map((n) => n.name ?? "");
    expect(nodes.some((n) => /coin|gold|silver|scale|key/i.test(n)), "the denied pieces exist, so the list matters").toBe(true);
  });
  it("S303-AC5: every flag in the yard is blue or yellow", () => {
    for (const p of DRESSING.filter((d) => /flag|banner/i.test(d.node))) expect(p.node).toMatch(/^(flag|banner)_(blue|yellow)$/);
  });
  it("S303-AC5: a stall piece stacked on the pallet stands on its top, not in the air", () => {
    const raised = STALL.filter((p) => p.y > 0);
    for (const p of raised) {
      const pallet = STALL.find((q) => q.node === "pallet" && q.x === p.x && q.z === p.z);
      expect(pallet, p.node).toBeDefined();
      const top = glbNodeBox(glbJson(MODEL_FILES.stall.file), "pallet")!;
      expect(p.y).toBeCloseTo(top.h * pallet!.scale, 1);
    }
  });
});
