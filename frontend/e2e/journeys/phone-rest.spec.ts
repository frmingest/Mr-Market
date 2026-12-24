import { FAKE_API } from "../../playwright.auth";
import { expect, figureAt, phoneRests, test, viewOf } from "../support/fixtures";

/** S312-AC5: a still phone rests, and a touch, by the stick or on the yard, wakes it. The rates are unit tests; that a due tick really draws is the last test here. */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
});

test("S312-AC5: a still phone rests and a touch wakes it @phone", async ({ page, taps, isMobile }) => {
  test.skip(!isMobile, "phone project only");
  await taps.coldLoad("/");
  const rests = (message: string, want: boolean) => expect.poll(() => phoneRests(page), { message, intervals: [100] }).toBe(want);
  await rests("nothing moves", true);

  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: { x: number; y: number }[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const start = (await figureAt(page))!;
  const stick = (await page.getByTestId("touch-stick").boundingBox())!;
  const at = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
  await send("touchStart", [at]);
  await send("touchMove", [{ x: at.x, y: at.y - stick.height / 2 }]);
  await rests("the stick is held", false);
  await expect.poll(async () => Math.abs((await figureAt(page))!.z - start.z), { message: "and the hero walks" }).toBeGreaterThan(0.5);
  await send("touchEnd", []);
  await rests("still again", true);

  const before = (await viewOf(page))!.yaw;
  await send("touchStart", [{ x: 195, y: 300 }]);
  await send("touchMove", [{ x: 260, y: 300 }]);
  await rests("the view turned", false);
  await send("touchEnd", []);
  expect((await viewOf(page))!.yaw).not.toBe(before);
});

test("S312-AC5: desktop never rests", async ({ page, taps, isMobile }) => {
  test.skip(isMobile, "desktop only");
  await taps.coldLoad("/");
  await page.waitForTimeout(2500);
  expect(await phoneRests(page)).toBe(false);
});

// Counts the ticks that really drew. The unit tests see only what was asked for; the 3D library may draw less.
test("S312-AC5: a walking phone really draws every tick, and a resting one at most about 30 a second @phone", async ({ page, taps, isMobile }) => {
  test.skip(!isMobile, "phone project only");
  await page.addInitScript(() => {
    const seen = { ticks: 0, drawn: 0, drew: false, at: 0 };
    (window as unknown as { __draws: typeof seen }).__draws = seen;
    const proto = WebGL2RenderingContext.prototype;
    const draw = proto.drawElements;
    proto.drawElements = function (...args: Parameters<typeof draw>) {
      seen.drew = true;
      draw.apply(this, args);
    };
    const tick = (at: number) => {
      seen.at = at;
      seen.ticks++;
      if (seen.drew) seen.drawn++;
      seen.drew = false;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await taps.coldLoad("/");
  const count = () => page.evaluate(() => ({ ...(window as unknown as { __draws: { ticks: number; drawn: number; at: number } }).__draws }));

  const cdp = await page.context().newCDPSession(page);
  const stick = (await page.getByTestId("touch-stick").boundingBox())!;
  const at = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: at.x, y: at.y - stick.height / 2 }] });
  await expect.poll(() => phoneRests(page)).toBe(false);
  const from = await count();
  await expect.poll(async () => (await count()).ticks - from.ticks).toBeGreaterThan(30);
  const to = await count();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  expect((to.drawn - from.drawn) / (to.ticks - from.ticks), "a tick of a 60 Hz screen or slower always draws").toBeGreaterThan(0.85);

  await expect.poll(() => phoneRests(page)).toBe(true);
  const rest = await count();
  await page.waitForTimeout(1500);
  const later = await count();
  expect(((later.drawn - rest.drawn) * 1000) / (later.at - rest.at), "draws a second at rest").toBeLessThan(33);
});
