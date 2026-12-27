// Where can he walk to? A flood fill over a grid, for the tests of a place's plan (S319-AC9). The game does not call it.
// It errs toward "no way": a passage narrower than the circle plus about one cell may read as shut. Pure.
import { MOVER_RADIUS } from "./mover";
import { depthIn, type Solid, type Spot } from "./solids";

export interface Reach {
  /** Whether he can stand somewhere within `within` metres of (x, z), having walked there from the start. */
  near(x: number, z: number, within: number): boolean;
}

/** Depth below this is only touching. */
const TOUCH = 1e-9;

/** The square that holds every spot where a circle of radius `r` can meet the solid: [minX, maxX, minZ, maxZ]. */
function around(s: Solid, r: number, extent: number): readonly [number, number, number, number] {
  if (!("kind" in s)) return [s.minX - r, s.maxX + r, s.minZ - r, s.maxZ + r];
  if (s.kind === "edge") return [-extent, extent, -extent, extent];
  const out = r + (s.kind === "disc" ? s.r : Math.hypot(s.w, s.d) / 2);
  return [s.x - out, s.x + out, s.z - out, s.z + out];
}

/**
 * Walks every way from `from` over the square from -extent to +extent, around `solids`, with a circle of radius `r`
 * on a grid of `cell` metres. Each solid is stamped on the cells near it only, so many small things stay quick.
 */
export function reachFrom(from: Readonly<Spot>, solids: readonly Solid[], extent: number, r = MOVER_RADIUS, cell = 0.25): Reach {
  const half = Math.ceil(extent / cell);
  const side = 2 * half + 1;
  const index = (v: number) => Math.round(v / cell) + half;
  const clamp = (i: number) => Math.max(0, Math.min(side - 1, i));
  // 0 open and not yet reached, 1 blocked, 2 reached.
  const grid = new Uint8Array(side * side);
  for (const s of solids) {
    const [minX, maxX, minZ, maxZ] = around(s, r, extent);
    for (let row = clamp(index(minZ)); row <= clamp(index(maxZ)); row++) {
      for (let col = clamp(index(minX)); col <= clamp(index(maxX)); col++) {
        if (depthIn((col - half) * cell, (row - half) * cell, r, s) > TOUCH) grid[row * side + col] = 1;
      }
    }
  }

  const queue = new Int32Array(side * side);
  let tail = 0;
  const visit = (col: number, row: number) => {
    if (col < 0 || row < 0 || col >= side || row >= side) return;
    const at = row * side + col;
    if (grid[at] !== 0) return;
    grid[at] = 2;
    queue[tail++] = at;
  };
  visit(index(from.x), index(from.z));
  for (let head = 0; head < tail; head++) {
    const col = queue[head] % side;
    const row = (queue[head] - col) / side;
    visit(col + 1, row);
    visit(col - 1, row);
    visit(col, row + 1);
    visit(col, row - 1);
  }

  return {
    near(x, z, within) {
      for (let row = clamp(index(z - within)); row <= clamp(index(z + within)); row++) {
        for (let col = clamp(index(x - within)); col <= clamp(index(x + within)); col++) {
          if (grid[row * side + col] !== 2) continue;
          if (Math.hypot((col - half) * cell - x, (row - half) * cell - z) <= within) return true;
        }
      }
      return false;
    },
  };
}
