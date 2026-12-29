// S319-AC8: the courtyard's castle and corner tower are scenery: keep.glb carries no flag, raven, ring or scaffold.
// scripts/assets/pack-keep.mjs makes the file; this reads what it made.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { glbBytes, glbJson, glbNodeBox, glbTopNodes, glbTriangles, MODELS_DIR } from "./glbJson";
import { MODEL_FILES } from "./modelFiles";

const FILE = MODEL_FILES.keep.file;

interface Piece {
  readonly node: string;
  readonly size: readonly number[];
  readonly blue: boolean;
}

/** The file's connected pieces (triangles that share a corner's place), with their size and whether all blue. */
function pieces(): Piece[] {
  const buf = readFileSync(join(MODELS_DIR, FILE));
  const length = buf.readUInt32LE(12);
  const j = JSON.parse(buf.toString("utf8", 20, 20 + length));
  const bin = buf.subarray(28 + length);
  const start = (i: number): number => j.bufferViews[j.accessors[i].bufferView].byteOffset;
  return j.meshes.flatMap((mesh: { name: string; primitives: { indices: number; attributes: Record<string, number> }[] }) => {
    const { indices, attributes } = mesh.primitives[0];
    const corner = (v: number) => [0, 1, 2].map((k) => bin.readFloatLE(start(attributes.POSITION) + v * 12 + k * 4));
    const colour = (v: number) => [0, 1, 2].map((k) => bin[start(attributes.COLOR_0) + v * 4 + k]);
    const list = Array.from({ length: j.accessors[indices].count }, (_, i) => bin.readUInt16LE(start(indices) + i * 2));
    const parent = new Map<string, string>();
    const key = (v: number) => corner(v).map((c) => c.toFixed(4)).join();
    const find = (x: string): string => (parent.has(x) ? find(parent.get(x)!) : x);
    for (let t = 0; t < list.length; t += 3) {
      for (const other of [list[t + 1], list[t + 2]]) {
        const [a, b] = [find(key(list[t])), find(key(other))];
        if (a !== b) parent.set(a, b);
      }
    }
    const groups = new Map<string, number[]>();
    for (const v of list) {
      const root = find(key(v));
      groups.set(root, [...(groups.get(root) ?? []), v]);
    }
    return [...groups.values()].map((vs) => ({
      node: mesh.name,
      size: [0, 1, 2].map((k) => Math.max(...vs.map((v) => corner(v)[k])) - Math.min(...vs.map((v) => corner(v)[k]))),
      blue: vs.every((v) => colour(v)[2] > colour(v)[0] * 2),
    }));
  });
}

describe("S319-AC8: scenery is no fact", () => {
  const j = glbJson(FILE);

  it("S319-AC8: the file holds the castle and the corner tower, and no node or mesh named for a mark", () => {
    expect(glbTopNodes(j)).toEqual(["keep", "corner_tower"]);
    const names = [...(j.nodes ?? []), ...((j.meshes ?? []) as { name?: string }[])].map((n) => n.name ?? "");
    for (const name of names) expect(name).not.toMatch(/flag|raven|ring|scaffold/i);
  });

  it("S319-AC8: no flag pole and no pennant is left among the pieces", () => {
    const all = pieces();
    expect(all.length).toBeGreaterThan(100);
    // A pole was thin and upright, 0.24 or 0.28 tall. A pennant was a small, thin, blue cloth, 0.11 tall.
    const poles = all.filter(({ size: [w, h, d] }) => w < 0.05 && d < 0.05 && h > 0.22 && h < 0.3);
    const pennants = all.filter(({ blue, size: [w, h, d] }) => blue && h < 0.2 && Math.min(w, d) < 0.07);
    expect(poles).toEqual([]);
    expect(pennants).toEqual([]);
  });

  it("S319-AC8: nothing stands above the roof knobs", () => {
    expect(glbNodeBox(j, "keep")!.h).toBeCloseTo(3.8, 2);
    expect(glbNodeBox(j, "corner_tower")!.h).toBeCloseTo(2.29, 2);
  });

  it("keeps the plan's triangle budget, one material, colours in the vertices and no picture", () => {
    const triangles = (name: string) => {
      const mesh = j.nodes![j.scenes![0].nodes![glbTopNodes(j).indexOf(name)]].mesh!;
      return glbTriangles({ ...j, meshes: [j.meshes![mesh]] });
    };
    expect(triangles("keep")).toBeLessThanOrEqual(5700);
    expect(4 * triangles("corner_tower")).toBeLessThanOrEqual(9700);
    expect(j.images ?? []).toEqual([]);
    expect((j as { materials?: unknown[] }).materials).toHaveLength(1);
    for (const m of j.meshes!) expect(Object.keys(m.primitives[0].attributes)).toEqual(["POSITION", "NORMAL", "COLOR_0"]);
    expect(glbBytes(FILE)).toBeLessThanOrEqual(400 * 1024);
  });
});
