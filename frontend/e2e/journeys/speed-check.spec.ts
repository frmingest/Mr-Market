import { FAKE_API } from "../../playwright.auth";
import { expect, figureAt, modelsState, test, viewOf, worldReady } from "../support/fixtures";

/** S312-AC10: the speed check from the developer view, on a phone. Headless frames say nothing about a real phone, so no rate is judged. */

/** Where the hero stands on arrival (the yard's plan). */
const START = { x: 0, z: 10 };

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
});

test("S312-AC10: the check walks, lists its numbers and copies them @phone", async ({ page, taps, isMobile, context }) => {
  test.skip(!isMobile, "one 30 s run is enough");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await taps.coldLoad("/?debug");
  await expect.poll(() => modelsState(page)).toBe("drawn");
  // Away from the start first: the check itself goes back there.
  await page.keyboard.down("ArrowDown");
  await expect.poll(async () => (await figureAt(page))!.z).toBeGreaterThan(START.z + 1);
  await page.keyboard.up("ArrowDown");
  const check = page.getByTestId("speed-check");
  const saved = () => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  const savedBefore = await saved();
  const sent: string[] = [];
  page.on("request", (q) => sent.push(`${q.method()} ${q.url()}`));
  await check.getByRole("button", { name: "Speed check" }).tap();
  await expect(check.getByRole("status")).toHaveText("Checking for 30 seconds. A touch stops it.");
  await expect.poll(async () => (await figureAt(page))!.z, { message: "from the start, the hero walks north by itself" }).toBeLessThan(START.z - 0.3);
  await expect.poll(async () => (await viewOf(page))!.yaw, { message: "the view turns by itself" }).toBeGreaterThan(0.5);
  const list = page.getByTestId("speed-list");
  await expect(list).toBeVisible({ timeout: 45_000 });
  for (const line of ["average", "slow5", "longest", "sharpness", "draws", "triangles", "fullPicture", "fetched"]) {
    await expect(list.locator(`[data-line='${line}'] dd`), `${line} is a real number`).toHaveText(/^\d+(\.\d+)?$/);
  }
  await expect(list.locator("[data-line='changes'] dd"), "the level never moves in e2e").toHaveText("0");
  await expect(list.locator("[data-line='screen'] dd")).toHaveText("390 x 844");
  await expect(check.getByRole("status")).toHaveText("Done");
  await check.getByRole("button", { name: "Copy" }).tap();
  await expect(check.getByRole("button", { name: "Copied" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(`average fps: ${await list.locator("[data-line='average'] dd").textContent()}`);
  // It fits the phone and leaves the page's own controls free.
  const box = (await check.boundingBox())!;
  for (const other of [page.getByTestId("dev-overlay"), page.getByTestId("touch-stick"), page.locator(".plain-view-button"), page.locator(".login-out"), page.getByRole("button", { name: "Weigh it" })]) {
    const o = (await other.boundingBox())!;
    const apart = o.y >= box.y + box.height || box.y >= o.y + o.height || o.x >= box.x + box.width || box.x >= o.x + o.width;
    expect(apart, "the list covers no other control").toBe(true);
  }
  // A browser that refuses the clipboard: the same line shows, to copy by hand.
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("refused"));
  });
  await check.getByRole("button", { name: "Copied" }).tap();
  await expect(page.getByTestId("speed-line")).toContainText("Copy this line by hand:");
  await expect(page.getByTestId("speed-line")).toContainText(copied);
  expect(sent, "nothing is sent").toEqual([]);
  expect(await saved(), "nothing is stored").toBe(savedBefore);
});

test("S312-AC10: held sideways, the list and Copy are clear of the other controls @phone", async ({ page, taps, isMobile }) => {
  test.skip(!isMobile, "a phone's layout");
  await taps.coldLoad("/?debug");
  // The widest typeface a phone may bring, so the slate is as wide as it gets.
  await page.evaluate(() => {
    document.body.style.fontFamily = "'DejaVu Sans', Verdana, sans-serif";
  });
  const check = page.getByTestId("speed-check");
  await check.getByRole("button", { name: "Speed check" }).tap();
  const list = page.getByTestId("speed-list");
  await expect(list).toBeVisible({ timeout: 45_000 });
  for (const size of [{ width: 844, height: 390 }, { width: 640, height: 360 }]) {
    await page.setViewportSize(size);
    await expect(list.locator("[data-line='average'] dd")).toBeInViewport({ ratio: 1 });
    const copy = check.getByRole("button", { name: "Copy" });
    await expect(copy).toBeInViewport({ ratio: 1 });
    await copy.click({ trial: true });
    const now = (await check.boundingBox())!;
    expect(now.height, "room for more than the button").toBeGreaterThan(200);
    for (const other of [page.getByTestId("dev-overlay"), page.getByTestId("touch-stick"), page.locator(".plain-view-button"), page.locator(".login-out"), page.locator(".cart-slate"), page.locator(".guide-on")]) {
      const o = (await other.boundingBox())!;
      const apart = o.y >= now.y + now.height || now.y >= o.y + o.height || o.x >= now.x + now.width || now.x >= o.x + o.width;
      expect(apart, `clear of ${other} at ${size.width} x ${size.height}`).toBe(true);
    }
  }
});

test("S312-AC10: a touch on the yard stops it with no numbers @phone", async ({ page, taps }) => {
  await taps.coldLoad("/?debug");
  const check = page.getByTestId("speed-check");
  await check.getByRole("button", { name: "Speed check" }).click();
  await expect(check.getByRole("status")).toContainText("Checking");
  await page.locator("canvas").click({ position: { x: 60, y: 450 } });
  await expect(check.getByRole("status")).toHaveText("Stopped");
  await expect(page.getByTestId("speed-list")).toHaveCount(0);
  await expect(check.getByRole("button", { name: "Speed check" })).toBeVisible();
});

test("S312-AC10: a key stops it, and without the developer view there is no button", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect(page.getByTestId("speed-check")).toHaveCount(0);
  await page.keyboard.press("p");
  const check = page.getByTestId("speed-check");
  await check.getByRole("button", { name: "Speed check" }).click();
  await expect(check.getByRole("status")).toContainText("Checking");
  await page.keyboard.press("ArrowUp");
  await expect(check.getByRole("status")).toHaveText("Stopped");
  await expect(check.getByRole("button", { name: "Speed check" }), "the keyboard's place is kept").toBeFocused();
});

test("S312-AC10: its own button stops it too, by click, Enter and Space, and starts it again", async ({ page, taps }) => {
  await taps.coldLoad("/?debug");
  const check = page.getByTestId("speed-check");
  const button = check.getByRole("button");
  for (const press of [() => button.click(), () => page.keyboard.press("Enter"), () => page.keyboard.press(" ")]) {
    await button.click();
    await expect(button).toHaveText("Stop");
    await expect(check.getByRole("status")).toContainText("Checking");
    await expect(button).toBeFocused();
    await press();
    await expect(check.getByRole("status")).toHaveText("Stopped");
    await expect(button).toHaveText("Speed check");
    const at = await figureAt(page);
    await page.waitForTimeout(500);
    expect(await figureAt(page), "the hero stands still again").toEqual(at);
  }
});

test("S312-AC10: a held Enter starts it once", async ({ page, taps }) => {
  await taps.coldLoad("/?debug");
  const check = page.getByTestId("speed-check");
  await check.getByRole("button").focus();
  // Each further `down` without an `up` is a key repeat.
  for (let i = 0; i < 4; i++) await page.keyboard.down("Enter");
  await expect(check.getByRole("status")).toContainText("Checking");
  await page.keyboard.up("Enter");
  await expect(check.getByRole("button")).toHaveText("Stop");
});

test("S312-AC10: the hero and the view go to the start", async ({ page, taps }) => {
  await taps.coldLoad("/?debug");
  const arrival = (await viewOf(page))!;
  // Walk first, then turn: both at once walks a circle, too small on a slow machine.
  await page.keyboard.down("ArrowLeft");
  await expect.poll(async () => Math.abs((await figureAt(page))!.x - START.x)).toBeGreaterThan(2.5);
  await page.keyboard.up("ArrowLeft");
  for (const key of ["e", "f", "-"]) await page.keyboard.down(key);
  await expect
    .poll(async () => {
      const v = (await viewOf(page))!;
      return Math.abs(v.yaw - arrival.yaw) > 0.6 && Math.abs(v.pitch - arrival.pitch) > 0.1 && Math.abs(v.distance - arrival.distance) > 0.5;
    }, { message: "turned, tilted and further off" })
    .toBe(true);
  for (const key of ["e", "f", "-"]) await page.keyboard.up(key);
  // Read in the page a few frames after the press, before the walk has gone far.
  const began = await page.evaluate(async () => {
    type Hook = { position(): { x: number; z: number }; view(): { yaw: number; pitch: number; distance: number } };
    const hook = (window as unknown as { __mm: Hook }).__mm;
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    document.querySelector<HTMLElement>("[data-speed-button]")!.click();
    for (let i = 0; i < 60 && hook.view().pitch !== 0.45; i++) await frame();
    return { at: hook.position(), view: hook.view() };
  });
  expect(began.at.x).toBeCloseTo(START.x, 1);
  expect(Math.abs(began.at.z - START.z)).toBeLessThan(2);
  expect(began.view.pitch).toBe(arrival.pitch);
  expect(began.view.distance).toBe(arrival.distance);
  expect(Math.abs(began.view.yaw)).toBeLessThan(0.5);
});

test("S312-AC10: a finger on its own button stops it @phone", async ({ page, taps, isMobile }) => {
  test.skip(!isMobile, "needs a touch screen");
  await taps.coldLoad("/?debug");
  const check = page.getByTestId("speed-check");
  await check.getByRole("button").tap();
  await expect(check.getByRole("status")).toContainText("Checking");
  await check.getByRole("button", { name: "Stop" }).tap();
  await expect(check.getByRole("status")).toHaveText("Stopped");
  await expect(check.getByRole("button")).toHaveText("Speed check");
});

test("S312-AC10: a hidden page, a lost picture and the Plain view stop it", async ({ page, taps }) => {
  await taps.coldLoad("/?debug");
  const check = page.getByTestId("speed-check");
  const begin = async () => {
    await check.getByRole("button", { name: "Speed check" }).click();
    await expect(check.getByRole("status")).toContainText("Checking");
  };
  const stopped = () => expect(check.getByRole("status")).toHaveText("Stopped");

  await begin();
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    delete (document as { visibilityState?: unknown }).visibilityState;
  });
  await stopped();

  await begin();
  // As a screen reader presses it: a click with no touch and no key before it.
  await page.getByRole("button", { name: "Plain view" }).evaluate((b: HTMLElement) => b.click());
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.locator(".plain-view-button").click();
  await stopped();
  await worldReady(page); // the new canvas has its picture, so the next step can take it away

  await begin();
  await page.evaluate(() => document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext());
  await stopped();
  await expect(page.getByTestId("speed-list")).toHaveCount(0);
});
