import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { nearKind } from "../../src/world/nearestTower";
import { towerLayout, type PlacedTower } from "../../src/world/towerLayout";
import { figureAt } from "./fixtures";

/**
 * Walking the figure in a browser test (S201 plan decision 12). There is no teleport and the hook stays read-only:
 * the helper holds arrow keys toward a spot, reads the hook's position every 100 ms, and lets go within 0.3 m.
 * The hero moves with weight (S304), so a step past the spot is walked back. The view starts behind the hero at
 * turn 0, so ArrowUp walks toward -z and ArrowLeft toward -x (S301-AC2).
 */

export const STEP_MS = 100;
const CLOSE = 0.3;
const GIVE_UP_MS = 20_000;

export interface Sample {
  /** The page's clock (performance.now), so it compares with times the page records. */
  readonly t: number;
  readonly x: number;
  readonly z: number;
}

async function sample(page: Page): Promise<Sample> {
  const s = await page.evaluate(() => {
    const at = (window as unknown as { __mm: { position: () => { x: number; z: number } | null } }).__mm.position();
    return { t: performance.now(), at };
  });
  if (!s.at) throw new Error("walk: the hook does not know where the figure is");
  return { t: s.t, x: s.at.x, z: s.at.z };
}

/** Walks one axis to `to`, holding the key toward it; walks back after a step past it. */
async function walkAxis(page: Page, axis: "x" | "z", to: number, log: Sample[], stop: number): Promise<void> {
  for (;;) {
    let s = await sample(page);
    log.push(s);
    let gap = to - s[axis];
    if (Math.abs(gap) <= CLOSE) return;
    const key = axis === "x" ? (gap < 0 ? "ArrowLeft" : "ArrowRight") : gap < 0 ? "ArrowUp" : "ArrowDown";
    const sign = Math.sign(gap);
    await page.keyboard.down(key);
    try {
      do {
        if (Date.now() > stop) {
          throw new Error(`walk: no closer than ${Math.abs(gap).toFixed(2)} m to ${axis} = ${to} after 20 s (blocked?)`);
        }
        await page.waitForTimeout(STEP_MS);
        s = await sample(page);
        log.push(s);
        gap = to - s[axis];
      } while (Math.abs(gap) > CLOSE && Math.sign(gap) === sign);
    } finally {
      await page.keyboard.up(key);
    }
    // Let the weight settle, then look again: still out of reach means walk back.
    await page.waitForTimeout(3 * STEP_MS);
  }
}

/** Walks to (x, z): x first, then z. Returns every position read on the way, with the page's time. */
export async function walkTo(page: Page, x: number, z: number): Promise<Sample[]> {
  if (!(await figureAt(page))) throw new Error("walk: the hook does not know where the figure is");
  const log: Sample[] = [];
  const stop = Date.now() + GIVE_UP_MS;
  await walkAxis(page, "x", x, log, stop);
  await walkAxis(page, "z", z, log, stop);
  log.push(await sample(page));
  return log;
}

/** The sample town as the yard places it: the same layout the page draws, from the same fixture. */
export function sampleLayout(): readonly PlacedTower[] {
  const file = new URL("../../../fixtures/worlds/sample-town.json", import.meta.url);
  return towerLayout(JSON.parse(readFileSync(file, "utf8"))["/world"].towers).placed;
}

/** How far out from a tower's edge the figure stands: inside the 2 m reach, clear of the mover's 0.35 m radius. */
const OUT = 1;

/** The fog tower nearest the start's side (largest z, then nearest x), and a spot 1 m south of it. */
export function fogSpot(placed: readonly PlacedTower[], start: { x: number; z: number }) {
  const fog = placed.filter((t) => t.fog);
  const t = fog.reduce((a, b) => (b.z > a.z || (b.z === a.z && Math.abs(b.x - start.x) < Math.abs(a.x - start.x)) ? b : a));
  return { tower: t, x: t.x, z: t.z + t.side / 2 + OUT };
}

/** The clear tower at the west end of the row nearest the start, and a spot 1 m west of it, outside the grid. */
export function clearSpot(placed: readonly PlacedTower[]) {
  const westX = Math.min(...placed.map((t) => t.x));
  const west = placed.filter((t) => !t.fog && t.x === westX);
  const t = west.reduce((a, b) => (b.z > a.z ? b : a));
  return { tower: t, x: t.x - t.side / 2 - OUT, z: t.z };
}

/** The first sample at which the figure stood next to `kind` (or, for "none", next to nothing). */
export function firstAt(log: readonly Sample[], placed: readonly PlacedTower[], kind: "none" | "clear" | "fog"): Sample | null {
  return log.find((s) => nearKind(s, placed) === kind) ?? null;
}
