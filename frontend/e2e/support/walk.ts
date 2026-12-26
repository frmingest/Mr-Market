import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { nearKind } from "../../src/world/nearestTower";
import { towerLayout, type PlacedTower } from "../../src/world/towerLayout";
import { expect, figureAt } from "./fixtures";

/**
 * Walking the figure in a browser test (S201 plan decision 12). There is no teleport and the hook stays read-only:
 * the helper holds arrow keys toward a spot, reads the hook's position every 100 ms, and lets go within 0.3 m.
 * It fails when the figure gets no closer for 20 s. On CI's software renderer the figure walks about 0.4 m/s
 * (frame time past the mover's step cap is dropped), so a walk to the towers, 17 m or more, is a nightly @slow test.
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
async function walkAxis(page: Page, axis: "x" | "z", to: number, log: Sample[]): Promise<void> {
  let best = Infinity;
  let stop = Date.now() + GIVE_UP_MS;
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
        if (Math.abs(gap) < best - 0.1) {
          best = Math.abs(gap);
          stop = Date.now() + GIVE_UP_MS;
        }
        if (Date.now() > stop) {
          throw new Error(`walk: no closer than ${Math.abs(gap).toFixed(2)} m to ${axis} = ${to} for 20 s (blocked?)`);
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
  await walkAxis(page, "x", x, log);
  await walkAxis(page, "z", z, log);
  log.push(await sample(page));
  return log;
}

/** The sample town as the yard places it: the same layout the page draws, from the same fixture. */
export function sampleLayout(): readonly PlacedTower[] {
  return layoutOf(sampleAnswer().towers);
}

/**
 * The shortest route in the sample town (S201-AC18): from the start, straight north through the 1 m gap between the
 * two middle fog towers of the row nearest the start, to a spot between that row and the clear row behind it, then
 * back south. The test checks each spot's kind with `nearKind`, so a changed layout fails loudly.
 */
export function straightSpots(placed: readonly PlacedTower[], start: { x: number; z: number }) {
  const fogRowZ = Math.max(...placed.filter((t) => t.fog).map((t) => t.z));
  const clearRowZ = Math.max(...placed.filter((t) => !t.fog && t.z < fogRowZ).map((t) => t.z));
  return { gap: { x: start.x, z: clearRowZ + 1.2 }, away: { x: start.x, z: fogRowZ + 5.3 } };
}

/** A tower list's layout, as the yard places it. */
export const layoutOf = (towers: readonly unknown[]) => towerLayout(towers as never).placed;

/** The sample town's answer, for a test that serves a changed town. */
export function sampleAnswer(): { towers: { id: string }[] } & Record<string, unknown> {
  const file = new URL("../../../fixtures/worlds/sample-town.json", import.meta.url);
  return JSON.parse(readFileSync(file, "utf8"))["/world"];
}

/** The first sample at which the figure stood next to `kind` (or, for "none", next to nothing). */
export function firstAt(log: readonly Sample[], placed: readonly PlacedTower[], kind: "none" | "clear" | "fog"): Sample | null {
  return log.find((s) => nearKind(s, placed) === kind) ?? null;
}

/** The first sample at which the figure no longer stood next to `kind`. */
export function firstOff(log: readonly Sample[], placed: readonly PlacedTower[], kind: "clear" | "fog"): Sample | null {
  return log.find((s) => nearKind(s, placed) !== kind) ?? null;
}

/**
 * East of the start, then north until the plate names the storm bell (S111). The bell is 1.2 m wide from x = 3.8 and
 * reach adds to each side, so no exact spot is needed: each key is held until something shows.
 */
export async function walkToBell(page: Page): Promise<void> {
  await page.keyboard.down("ArrowRight");
  try {
    await expect.poll(async () => (await figureAt(page))?.x ?? 0, { message: "walks east", intervals: [STEP_MS], timeout: 30_000 }).toBeGreaterThan(3.6);
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await page.keyboard.down("ArrowUp");
  try {
    await expect(page.getByTestId("knock-plate")).toContainText("Storm bell", { timeout: 30_000 });
  } finally {
    await page.keyboard.up("ArrowUp");
  }
}
