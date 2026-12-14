/**
 * The committed cold-load tap script (S201 plan decision 13, and every spec that says "taps from a cold load").
 * Moved here from reuse-parts/; the seed's three rows went with S201 rev 2. The `journeys` project runs each row on
 * desktop and the `phone` project at 390x844 touch, so a row is counted on both without a second file.
 *
 * One row per tap criterion: its AC ID, the cold-load URL, the steps and the limit. A step is a click (a tap on the
 * phone) on a role and name, a key, or a walk. The count comes from the `taps` fixture: it starts at the cold load and
 * counts clicks, taps and keys. A walk holds arrow keys (e2e/support/walk.ts) and adds no tap. A row with a walk is
 * @slow: CI's software renderer walks about 0.4 m/s, so it runs nightly, on desktop.
 * The AC ID must be written out in the row: scripts/check_ac_coverage.py finds it there.
 */
import { FAKE_API } from "../../playwright.auth";
import { yardWords } from "../../src/places/practice-yard/words";
import { expect, test } from "../support/fixtures";
import { sampleLayout, straightSpots, walkTo } from "../support/walk";

type Spot = { x: number; z: number };
type Step = { click: { role: "button" | "link"; name: string | RegExp } } | { key: string } | { walk: Spot };
type Row = { ac: string; task: string; url: string; steps: Step[]; limit: number; walks?: boolean };

const START = { x: 0, z: 10 };
const route = straightSpots(sampleLayout(), START);

const ROWS: Row[] = [
  {
    ac: "S201-AC24",
    task: "finish the guide",
    url: "/",
    limit: 1,
    walks: true,
    // The shortest route in the sample town (S201-AC18): fog, read, then the Plain view. The player also holds
    // arrow keys for the two walks (about 27 m); AC24 counts taps beside holds, so the limit is the one click.
    steps: [{ walk: route.gap }, { walk: route.away }, { click: { role: "button", name: "Plain view" } }],
  },
  {
    ac: "S201-AC24",
    task: "skip the guide",
    url: "/",
    limit: 1,
    steps: [{ click: { role: "button", name: yardWords.guide.skip } }],
  },
];

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

for (const row of ROWS) {
  const tag = row.walks ? "@slow" : "@phone";
  test(`${row.ac}: ${row.task} takes ${row.limit} tap(s) or fewer from a cold load`, { tag }, async ({ page, taps, isMobile }) => {
    await taps.coldLoad(row.url);
    await expect(page.getByTestId("guide-line")).toHaveText(yardWords.guide.reach);
    for (const step of row.steps) {
      if ("key" in step) await taps.press(step.key, row.task);
      else if ("walk" in step) await walkTo(page, step.walk.x, step.walk.z);
      else {
        const target = page.getByRole(step.click.role, { name: step.click.name });
        if (isMobile) await taps.tap(target, row.task);
        else await taps.click(target, row.task);
      }
    }
    // Either way the guide is over: no Skip, and the one key says so (Plain view done, or skipped).
    await expect(page.getByRole("button", { name: yardWords.guide.skip })).toHaveCount(0);
    const saved = JSON.parse((await page.evaluate(() => localStorage.getItem("mm.guide"))) ?? "{}");
    expect(saved.skipped === true || (saved.done ?? []).includes("plain"), "the guide is over").toBe(true);
    await taps.expectAtMost(row.limit, row.task);
  });
}
