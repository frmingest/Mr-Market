// The yard's ground and wall top as data (S307-AC5 and AC6, plan decision 5). Pure, no three. Metres, yard axes.
// Dressing only: the ground's two grass tones and its path, and the stones along the wall's top, are the same for
// every town and show no fact. Fixed hash, no seed and no Math.random, so two loads draw the same ground.

export interface YardShape {
  readonly size: number;
  readonly wall: { readonly height: number; readonly thickness: number };
  readonly spawn: { readonly x: number; readonly z: number };
  /** A gate in the south wall (a company's land, S103): the wall is open between its posts, `apart` centre to centre. */
  readonly gate?: { readonly x: number; readonly z: number; readonly apart: number };
}

/** What sounds of stone underfoot: a walled plan's own path, or a place's own question (S319, the courtyard). */
export type Underfoot = YardShape | ((x: number, z: number) => boolean);

/** The path runs from just south of the spawn straight north to the first tower row's front. */
export const PATH = { halfWidth: 0.8, edge: 0.5, north: -7.4, southPast: 2 } as const;
/** Size of a grass patch, metres: about two strides, so the tones read as patches and not as noise. */
export const PATCH = 4;

/** A whole-number hash to [0, 1). Same input, same output, on every machine. */
export function hash01(ix: number, iz: number): number {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** How much of the dark grass tone shows at (x, z): 0 light, 1 dark, smooth between patches. */
export function grassShade(x: number, z: number): number {
  const gx = x / PATCH;
  const gz = z / PATCH;
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = smooth(gx - ix);
  const fz = smooth(gz - iz);
  const a = hash01(ix, iz);
  const b = hash01(ix + 1, iz);
  const c = hash01(ix, iz + 1);
  const d = hash01(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

/** How much path shows at (x, z): 1 on the path, 0 off it, a soft edge between. */
export function pathShade(x: number, z: number, plan: YardShape): number {
  const south = plan.gate ? plan.gate.z : plan.spawn.z + PATH.southPast; // to the gate, where there is one
  if (z < PATH.north || z > south) return 0;
  const off = Math.abs(x - plan.spawn.x) - PATH.halfWidth;
  if (off <= 0) return 1;
  return Math.max(0, 1 - off / PATH.edge);
}

/** Where the ground's vertices stand along x and z (S314-AC6): a metre apart, which the 4 m grass patches never show,
 * and half a metre apart across the path's soft edges and at its two ends. */
export function groundLines(plan: YardShape): { readonly xs: readonly number[]; readonly zs: readonly number[] } {
  const half = plan.size / 2;
  const reach = PATH.halfWidth + PATH.edge + 0.5;
  const south = plan.gate ? plan.gate.z : plan.spawn.z + PATH.southPast;
  const line = (fine: (at: number) => boolean) => {
    const out: number[] = [];
    for (let i = 0; i <= plan.size * 2; i += 1) {
      const at = -half + i / 2;
      if (i % 2 === 0 || fine(at)) out.push(at);
    }
    return out;
  };
  return {
    xs: line((x) => Math.abs(x - plan.spawn.x) <= reach),
    zs: line((z) => Math.abs(z - PATH.north) <= 1 || Math.abs(z - south) <= 1),
  };
}

/** The stones on the wall's top: about one every `step` metres along the middle of each wall, spaced to land on
 * the corners, each corner once. */
export const WALL_STONE = { side: 0.4, height: 0.35, step: 1.2 } as const;

export function wallStones(plan: YardShape): ReadonlyArray<readonly [number, number]> {
  const mid = plan.size / 2 + plan.wall.thickness / 2;
  const n = Math.round((2 * mid) / WALL_STONE.step);
  const step = (2 * mid) / n;
  const out: Array<readonly [number, number]> = [];
  for (let i = 0; i <= n; i += 1) {
    const t = round(-mid + i * step);
    out.push([t, -mid]); // north, south: these hold the corners
    if (!plan.gate || Math.abs(t - plan.gate.x) > plan.gate.apart / 2) out.push([t, mid]); // none floats in the gate
    if (i > 0 && i < n) out.push([-mid, t], [mid, t]); // west, east, corners left out
  }
  return out;
}

/** The south wall as it is drawn: its spans along x, one, or the two beside the gate. The mover keeps the whole wall. */
export function southWall(plan: YardShape): ReadonlyArray<readonly [number, number]> {
  const o = plan.size / 2 + plan.wall.thickness;
  if (!plan.gate) return [[-o, o]];
  const { x, apart } = plan.gate;
  return [
    [-o, x - apart / 2],
    [x + apart / 2, o],
  ];
}

const round = (n: number): number => Math.round(n * 1000) / 1000;
