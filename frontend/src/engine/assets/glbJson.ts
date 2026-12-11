// From Aladdin frontend/src/game3d/glbJson.ts (S303-T1, plan decision 3); reads public/models/<file>.
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** Test helper: the JSON header of a .glb in public/models/, read without any 3D code. */
export interface GlbNode {
  name?: string;
  mesh?: number;
  children?: number[];
  scale?: number[];
}

export interface GlbJson {
  nodes?: GlbNode[];
  scenes?: { nodes?: number[] }[];
  meshes?: { primitives: { indices?: number; attributes: Record<string, number> }[] }[];
  accessors?: { count: number }[];
  images?: unknown[];
  skins?: { joints: number[] }[];
  animations?: { name?: string; channels: { target: { node?: number; path: string } }[] }[];
  extensionsUsed?: string[];
}

export const MODELS_DIR = join(__dirname, "../../../public/models");

export function glbJson(file: string): GlbJson {
  const buf = readFileSync(join(MODELS_DIR, file));
  if (buf.toString("ascii", 0, 4) !== "glTF") throw new Error(`${file} is not a glb`);
  return JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)));
}

export const glbBytes = (file: string): number => statSync(join(MODELS_DIR, file)).size;

export function glbTopNodes(j: GlbJson): string[] {
  return (j.scenes?.[0]?.nodes ?? []).map((i) => j.nodes?.[i]?.name ?? "");
}

export function glbTriangles(j: GlbJson): number {
  let t = 0;
  for (const m of j.meshes ?? []) for (const p of m.primitives) t += p.indices === undefined ? 0 : (j.accessors?.[p.indices]?.count ?? 0) / 3;
  return t;
}

export function glbJointNames(j: GlbJson): string[] {
  return (j.skins?.[0]?.joints ?? []).map((i) => j.nodes?.[i]?.name ?? "");
}

/** A top-level node's size in its own units, from its meshes' position bounds and the nodes' scales (KayKit pack nodes
 * carry no rotation). Null when the file has no node of that name. */
export function glbNodeBox(j: GlbJson, name: string): { w: number; h: number; d: number; minY: number } | null {
  const top = (j.scenes?.[0]?.nodes ?? []).find((i) => j.nodes?.[i]?.name === name);
  if (top === undefined) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const walk = (k: number, scale: readonly number[]) => {
    const n = (j.nodes ?? [])[k];
    const s = [scale[0] * (n.scale?.[0] ?? 1), scale[1] * (n.scale?.[1] ?? 1), scale[2] * (n.scale?.[2] ?? 1)];
    if (n.mesh !== undefined) {
      for (const p of j.meshes?.[n.mesh]?.primitives ?? []) {
        const a = j.accessors?.[p.attributes.POSITION] as { min?: number[]; max?: number[] } | undefined;
        if (!a?.min || !a.max) continue;
        for (let d = 0; d < 3; d += 1) {
          min[d] = Math.min(min[d], a.min[d] * s[d]);
          max[d] = Math.max(max[d], a.max[d] * s[d]);
        }
      }
    }
    for (const c of n.children ?? []) walk(c, s);
  };
  walk(top, [1, 1, 1]);
  return { w: max[0] - min[0], h: max[1] - min[1], d: max[2] - min[2], minY: min[1] };
}
