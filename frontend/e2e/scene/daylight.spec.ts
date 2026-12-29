import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { build, type Rollup } from "vite";
import type { ColourToken } from "../../src/engine/look/gameTokens";
import type { TowerLookToken } from "../../src/world/towerLooks";
import { MIST_ALPHA } from "../../src/world/towerShape";
import { FAKE_API } from "../../playwright.auth";
import { expect, modelsState, test, worldReady } from "../support/fixtures";
import type { drawPatches, Facing, Patch } from "../support/swatches";

/**
 * S318-AC3, AC5 and AC8: the four lights in a browser. For AC5 the yard's own colours are drawn as patches under the yard's own light, and every
 * pair that tells a fact must keep at least half of the smallest difference such a pair has by day.
 */

const HOURS = { morning: 7, day: 12, evening: 19, night: 22 } as const;
const WALLS: readonly TowerLookToken[] = ["wallBasalt", "wallGranite", "wallBrick", "wallTimber", "wallRotted", "wallNotApplicable", "wallUnsurveyed"];

type Pair = readonly [string, Patch, Patch, Facing, Facing];
const of = (colour: ColourToken): Patch => ({ colour });
const SKIES: ReadonlyArray<readonly [string, Patch]> = [["the horizon", { colour: "sky", up: 0 }], ["the high sky", { colour: "sky", up: 0.6 }]];
const onWalls = (colour: ColourToken, facing: Facing): Pair[] => WALLS.map((w) => [`${colour} on ${w}`, of(colour), of(w), facing, facing]);
/** A mist against what stands behind it: the same thing with and without the mist before it. */
const misty = (what: string, alpha: number, facing: Facing): Pair[] => [
  ...WALLS.map((w): Pair => [`${what} on ${w}`, { colour: w, mist: alpha }, of(w), facing, facing]),
  [`${what} on the ground`, { colour: "ground", mist: alpha }, of("ground"), "up", "up"],
  ...SKIES.map(([name, sky]): Pair => [`${what} on ${name}`, { ...sky, mist: alpha }, sky, facing, facing]),
];
/** Each kind of pair is held to its own day. Walls and what stands on them are looked at from both sides, in the sun and out of it. */
type Kind = readonly [string, readonly Pair[]];
const KINDS: readonly Kind[] = (["south", "north"] as const).flatMap((f): Kind[] => [
  [`two walls, ${f}`, WALLS.flatMap((a, i) => WALLS.slice(i + 1).map((b): Pair => [`${a} and ${b}`, of(a), of(b), f, f]))],
  [`the flag, ${f}`, onWalls("whyFlag", f)],
  [`the seal's wax, ${f}`, onWalls("sealWax", f)],
  [`the seal's paper, ${f}`, onWalls("sealPaper", f)],
  [`the raven, ${f}`, onWalls("ravenBlack", f)],
  [`Mr Market's coat, ${f}`, [["coat and ground", of("crierCoat"), of("ground"), f, "up"]]],
  [`his mask, ${f}`, [["mask and face", of("crierTrim"), of("crierSkin"), f, f]]],
  [`the scaffold, ${f}`, [...onWalls("scaffold", f), ["scaffold and ground", of("scaffold"), of("ground"), f, "up"], ...SKIES.map(([name, sky]): Pair => [`scaffold and ${name}`, of("scaffold"), sky, f, f])]],
  [`the foot mist, ${f}`, misty("mist", MIST_ALPHA.foot, f)],
  [`the cloud, ${f}`, misty("cloud", MIST_ALPHA.cloud, f)],
]).concat([["the ring's water", [["water and bed", of("water"), of("ditchBed"), "up", "up"], ["deep water and bed", of("waterDeep"), of("ditchBed"), "up", "up"]]]]);

/** Puts swatches.ts, with the game's own modules, on a blank page. */
async function openSwatches(page: Page): Promise<void> {
  const out = (await build({
    configFile: false,
    logLevel: "error",
    build: { write: false, minify: false, lib: { entry: fileURLToPath(new URL("../support/swatches.ts", import.meta.url)), formats: ["iife"], name: "swatches" } },
  })) as Rollup.RollupOutput[];
  await page.goto("about:blank");
  await page.addScriptTag({ content: out[0]!.output[0].code });
}

/** How far apart two screen colours look: the plain distance in CIE L*a*b*. */
function apart(one: readonly number[], two: readonly number[]): number {
  const lab = (rgb: readonly number[]) => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [x, y, z] = [f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), f(0.2126 * r + 0.7152 * g + 0.0722 * b), f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089)];
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const [a, b] = [lab(one), lab(two)];
  return Math.hypot(...a.map((v, i) => v - b[i]!));
}

test("S318-AC5: every fact can be told in every light", async ({ page }) => {
  await openSwatches(page);
  const asks = KINDS.flatMap(([, pairs]) => pairs.flatMap(([, a, b, fa, fb]) => Object.values(HOURS).flatMap((hour) => [{ patch: a, facing: fa, hour }, { patch: b, facing: fb, hour }])));
  const seen = await page.evaluate((all) => (window as unknown as { swatches: { drawPatches: typeof drawPatches } }).swatches.drawPatches(all), asks);
  let at = 0;
  const faint: string[] = [];
  for (const [kind, pairs] of KINDS) {
    const rows = pairs.map(([name]) => ({ name, by: Object.fromEntries(Object.keys(HOURS).map((h) => [h, apart(seen[at++]!, seen[at++]!)])) }));
    const least = Math.min(...rows.map((r) => r.by.day!));
    expect(least, `${kind}: by day every pair differs`).toBeGreaterThan(0);
    for (const r of rows) for (const [h, d] of Object.entries(r.by)) if (d < least / 2) faint.push(`${kind}: ${r.name}, ${h}: ${d.toFixed(1)}, half of the day's least is ${(least / 2).toFixed(1)}`);
    test.info().annotations.push({ type: "readable", description: `${kind}: day ${least.toFixed(1)}; ${Object.keys(HOURS).map((h) => `${h} ${Math.min(...rows.map((r) => r.by[h]!)).toFixed(1)}`).join(", ")}` });
  }
  expect(faint).toEqual([]);
});

/** S319-AC5: the same things on the courtyard's paving, each held to half of its own kind's smallest day difference. */
const COBBLES = ["cobble", "cobbleDark"] as const;
const onCobbles = COBBLES.flatMap((c): Kind[] => [
  [`Mr Market's coat on ${c}`, [["coat", of("crierCoat"), of(c), "south", "up"]]],
  [`the scaffold on ${c}`, (["south", "north"] as const).map((f): Pair => [`scaffold ${f}`, of("scaffold"), of(c), f, "up"])],
  [`the foot mist on ${c}`, [["mist", { colour: c, mist: MIST_ALPHA.foot }, of(c), "up", "up"]]],
  [`the ring's water on ${c}`, [["water", of("water"), of(c), "up", "up"], ["deep water", of("waterDeep"), of(c), "up", "up"]]],
  [`the ditch on ${c}`, [["bed", of("ditchBed"), of(c), "up", "up"]]],
  [`the posts on ${c}`, (["south", "north"] as const).map((f): Pair => [`post ${f}`, of("markPost"), of(c), f, "up"])],
]);

test("S319-AC5: what tells a fact stays readable on the courtyard's cobbles, in every light", async ({ page }) => {
  await openSwatches(page);
  const asks = onCobbles.flatMap(([, pairs]) => pairs.flatMap(([, a, b, fa, fb]) => Object.values(HOURS).flatMap((hour) => [{ patch: a, facing: fa, hour }, { patch: b, facing: fb, hour }])));
  const seen = await page.evaluate((all) => (window as unknown as { swatches: { drawPatches: typeof drawPatches } }).swatches.drawPatches(all), asks);
  let at = 0;
  const faint: string[] = [];
  for (const [kind, pairs] of onCobbles) {
    const rows = pairs.map(([name]) => ({ name, by: Object.fromEntries(Object.keys(HOURS).map((h) => [h, apart(seen[at++]!, seen[at++]!)])) }));
    const least = Math.min(...rows.map((r) => r.by.day!));
    for (const r of rows) for (const [h, d] of Object.entries(r.by)) if (d < least / 2) faint.push(`${kind}: ${r.name}, ${h}: ${d.toFixed(1)}, half of the day's least is ${(least / 2).toFixed(1)}`);
    test.info().annotations.push({ type: "readable", description: `${kind}: ${Object.keys(HOURS).map((h) => `${h} ${Math.min(...rows.map((r) => r.by[h]!)).toFixed(1)}`).join(", ")}` });
  }
  console.log(test.info().annotations.map((a) => a.description).join("\n"));
  expect(faint).toEqual([]);
});

test("S318-AC3: evening, night and morning, as the yard is drawn", async ({ page }) => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
  await page.setViewportSize({ width: 720, height: 450 });
  /** The mean colour of a patch of open ground, left of the path. */
  const ground = async (hour: number) => {
    await page.goto(`/?hour=${hour}`);
    await worldReady(page);
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    const png = (await page.screenshot({ clip: { x: 150, y: 330, width: 60, height: 40 } })).toString("base64");
    const reader = await page.context().newPage(); // a blank page, so the game's own rules on pictures do not apply
    const mean = await reader.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [image.width, image.height];
      const pen = canvas.getContext("2d")!;
      pen.drawImage(image, 0, 0);
      const dots = pen.getImageData(0, 0, image.width, image.height).data;
      return [0, 1, 2].map((k) => dots.filter((_, i) => i % 4 === k).reduce((a, b) => a + b, 0) / (dots.length / 4));
    }, png);
    await reader.close();
    return { warmth: mean[0]! / mean[2]!, bright: mean[0]! + mean[1]! + mean[2]! };
  };
  const [morning, day, evening, night] = [await ground(HOURS.morning), await ground(HOURS.day), await ground(HOURS.evening), await ground(HOURS.night)];
  expect(evening.warmth, "warm in the evening").toBeGreaterThan(day.warmth * 1.2);
  expect(night.warmth, "blue at night").toBeLessThan(day.warmth * 0.9);
  expect(night.bright, "dimmer at night").toBeLessThan(day.bright * 0.8);
  expect(morning.warmth, "the morning is paler than the evening").toBeLessThan(evening.warmth);
});

test("S318-AC8: the hour is not kept or sent, and no word changes with it", async ({ page }) => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
  const visit = async (hour: number) => {
    const asked: string[] = [];
    const note = (r: import("@playwright/test").Request) => {
      if (r.url().includes("/api/")) asked.push(`${r.method()} ${new URL(r.url()).pathname}${new URL(r.url()).search} ${r.postData() ?? ""}`);
    };
    page.on("request", note);
    await page.goto(`/?hour=${hour}`);
    await worldReady(page);
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    page.off("request", note);
    const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
    return { asked: asked.sort(), kept, words: await page.locator("body").innerText() };
  };
  expect(await visit(HOURS.night)).toEqual(await visit(HOURS.day));
});
