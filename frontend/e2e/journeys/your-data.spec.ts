import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, figureAt, test, towerCount } from "../support/fixtures";

/**
 * S905-AC13 to AC17 on the screen. The world answer and `/api/my-data` are answered here: the demo stack
 * serves the sample town, which has no Menu. No server is asked for anything, so this runs with MM_FAKE_API=1 too.
 * Every company is the made-up sample town's.
 */

const sample = (JSON.parse(readFileSync(fileURLToPath(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url)), "utf8")) as Record<string, { towers: Record<string, unknown>[] } & Record<string, unknown>>)["/world"];
const real = (towers = sample.towers) => ({ ...sample, mode: "real", towers });
const COPY = '{\n"format": "mr-market-copy-v1",\n"made_at": "2026-12-23T10:00:00+00:00",\n"tables": {}\n}\n';
const NAME = "mr-market-2026-12-23.json";
const copyFile = { name: NAME, mimeType: "application/json", buffer: Buffer.from(COPY) };

type Page = import("@playwright/test").Page;
type Taps = import("../support/fixtures").Taps;

async function town(page: Page, answer: () => ReturnType<typeof real> = () => real()) {
  await page.route("**/api/world", (r) => r.fulfill({ json: answer() }));
  await page.route("**/api/my-data**", (r) =>
    r.request().method() === "GET"
      ? r.fulfill({ body: COPY, contentType: "application/json", headers: { "Content-Disposition": `attachment; filename="${NAME}"` } })
      : r.fulfill({ json: r.request().method() === "DELETE" ? { outcome: "deleted" } : { outcome: "restored", made_at: "2026-12-23T10:00:00+00:00" } }),
  );
}

/** The browser logs a real 4xx or 5xx as a console error, which the fixtures refuse, so the page's own fetch answers. */
async function answerItself(page: Page, status: number | "lost", body: unknown = null) {
  await page.addInitScript(
    ([s, b]) => {
      const real = window.fetch;
      window.fetch = (input, init) => {
        if (!String(input).includes("/api/my-data")) return real(input, init);
        return s === "lost" ? Promise.reject(new TypeError("down")) : Promise.resolve(new Response(JSON.stringify(b), { status: s as number }));
      };
    },
    [status, body] as const,
  );
}

async function openPanel(page: Page) {
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Your data" }).click();
  await expect(page.getByRole("heading", { name: "Your data" })).toBeFocused();
}

// Every pixel is drawn in software in CI, and nothing here is about a big screen: at 1440 x 900 a slow runner drew one
// frame a second and tests ran into the 90 s limit. 720 x 450 as in towers.spec.ts; the phone project keeps its own size.
test.beforeEach(async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 720, height: 450 });
});

const panel = (page: Page) => page.getByRole("dialog", { name: "Your data" });
const line = (page: Page) => page.getByTestId("your-data-line");
const words = async (page: Page) => (await panel(page).innerText()).split(/\s+/).filter(Boolean).length;

async function fits(page: Page) {
  const size = page.viewportSize();
  if (!size) throw new Error("no viewport");
  for (const b of await panel(page).locator("button, input:not([type=file])").all()) {
    const box = await b.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
    expect(box!.y + box!.height).toBeLessThanOrEqual(size.height);
  }
  expect(await panel(page).evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
}

test("S905-AC13: a copy in three taps", { tag: "@phone" }, async ({ page, taps, isMobile }) => {
  await town(page);
  await taps.coldLoad("/?place=yard");
  const press = (t: Taps, name: string) => {
    const b = page.getByRole("button", { name });
    return isMobile ? t.tap(b, "copy") : t.click(b, "copy");
  };
  await press(taps, "Menu");
  await press(taps, "Your data");
  await expect(panel(page)).toContainText("Keep it private.");
  const file = page.waitForEvent("download");
  await press(taps, "Save a copy");
  const got = await file;
  expect(got.suggestedFilename()).toBe(NAME);
  expect(readFileSync(await got.path(), "utf8")).toBe(COPY);
  await expect(line(page)).toHaveText("Copy saved. Keep it private.");
  await taps.expectAtMost(3, "copy");
  await test.info().attach("your-data.png", { body: await page.screenshot(), contentType: "image/png" });
});

test("S905-AC13: the practice town has no Your data", { tag: "@phone" }, async ({ page }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sample, mode: "sample" } }));
  await page.goto("/?place=yard");
  await expect(page.getByTestId("practice-badge")).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Your data" })).toHaveCount(0);
});

test("S905-AC15: a copy comes back", { tag: "@phone" }, async ({ page }) => {
  let restored = false;
  await town(page, () => real(restored ? sample.towers : []));
  await page.goto("/?place=yard");
  await expect.poll(() => towerCount(page)).toBe(0);
  await openPanel(page);
  restored = true;
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Bring a copy back" }).click();
  await (await chooser).setFiles(copyFile);
  await expect(line(page)).toHaveText("Your copy is back. Made 2026-12-23.");
  await test.info().attach("your-data-back.png", { body: await page.screenshot(), contentType: "image/png" });
  await page.getByRole("button", { name: "Close" }).click();
  await expect.poll(() => towerCount(page)).toBe(sample.towers.length);
  await expect(panel(page)).toHaveCount(0);
});

test("S905-AC16: a failed copy saves no file", async ({ page }) => {
  await town(page);
  await answerItself(page, 500, { error: "failed" });
  let downloads = 0;
  page.on("download", () => downloads++);
  await page.goto("/?place=yard");
  await openPanel(page);
  await page.getByRole("button", { name: "Save a copy" }).click();
  await expect(line(page)).toHaveText("No copy was saved. Try again.");
  expect(downloads).toBe(0);
});

test("S905-AC16: a lost bring back reads not known, and closing reloads", async ({ page }) => {
  await town(page);
  await answerItself(page, "lost");
  await page.goto("/?place=yard");
  await openPanel(page);
  await page.getByTestId("your-data-input").setInputFiles(copyFile);
  await expect(line(page)).toHaveText("Not known if restored. Close to reload.");
  await expect(panel(page).getByRole("button")).toHaveText(["Close"]);
  const loaded = page.waitForEvent("load");
  await page.keyboard.press("Escape");
  await loaded;
  await expect(panel(page)).toHaveCount(0);
});

test("S905-AC17: focus and Esc; typing walks no hero", async ({ page }) => {
  await town(page);
  await page.goto("/?place=yard");
  await expect.poll(() => towerCount(page)).toBe(sample.towers.length);
  await openPanel(page);
  const before = await figureAt(page);
  for (const key of ["ArrowUp", "ArrowLeft", "w"]) {
    await page.keyboard.down(key);
    // The frames that would walk him: wait for ten of them, not for the clock.
    await page.evaluate(() => new Promise<void>((done) => { let n = 0; const f = () => (++n < 10 ? requestAnimationFrame(f) : done()); requestAnimationFrame(f); }));
    await page.keyboard.up(key);
  }
  expect(await figureAt(page)).toEqual(before);
  await page.keyboard.press("v");
  await expect(panel(page)).toBeVisible();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    expect(await panel(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Your data" })).toBeFocused();
});

test("S905-AC17: phone fit, 44 px, no stick, at most 35 words", { tag: "@phone" }, async ({ page, isMobile }) => {
  await town(page);
  await page.goto("/?place=yard");
  if (isMobile) await expect(page.getByTestId("touch-stick")).toBeVisible();
  await openPanel(page);
  await expect(page.getByTestId("touch-stick")).toHaveCount(0);
  await page.getByTestId("your-data-input").setInputFiles(copyFile);
  await expect(line(page)).toContainText("Your copy is back.");
  expect(await words(page)).toBeLessThanOrEqual(35);
  await page.getByRole("button", { name: "Close" }).click();
  await openPanel(page);
  await page.getByRole("button", { name: "Save a copy" }).click();
  await expect(line(page)).toHaveText("Copy saved. Keep it private.");
  for (const size of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(size);
    await fits(page);
  }
  expect(await words(page)).toBeLessThanOrEqual(35);
});

const marks = (page: Page) => page.evaluate(() => [Object.keys(localStorage).sort(), Object.keys(sessionStorage).sort()]);

async function openDelete(page: Page) {
  await openPanel(page);
  await panel(page).getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("heading", { name: "Your data" })).toBeFocused();
}

test("S905-AC14: deleted, marks cleared, empty town", { tag: "@phone" }, async ({ page }) => {
  let deleted = false;
  await town(page, () => real(deleted ? [] : sample.towers));
  await page.goto("/?place=yard");
  await expect.poll(() => towerCount(page)).toBe(sample.towers.length);
  await page.evaluate(() => {
    for (const store of [localStorage, sessionStorage]) {
      store.setItem("mm.made-up", "1");
      store.setItem("kept", "1");
    }
  });
  await openDelete(page);
  await expect(panel(page)).toContainText("All your companies and records go.");
  await expect(panel(page)).toContainText("Only a copy undoes this.");
  await expect(panel(page)).toContainText("Host backups may last longer.");
  // A way back first: the copy can be saved from here.
  const file = page.waitForEvent("download");
  await panel(page).getByRole("button", { name: "Save a copy" }).click();
  expect((await file).suggestedFilename()).toBe(NAME);
  const last = panel(page).getByRole("button", { name: "Delete for good" });
  await expect(last).toBeDisabled();
  const box = panel(page).getByLabel("Type DELETE");
  await box.fill("delet");
  await expect(last).toBeDisabled();
  await box.fill(" delete ");
  await expect(last).toBeEnabled();
  deleted = true;
  await last.click();
  await expect(line(page)).toHaveText("Everything is deleted.");
  for (const keys of await marks(page)) {
    expect(keys).toContain("kept");
    expect(keys.filter((k) => k.startsWith("mm."))).toEqual([]);
  }
  await test.info().attach("your-data-deleted.png", { body: await page.screenshot(), contentType: "image/png" });
  // A mark written while the result is up goes too, before the page loads again.
  await page.evaluate(() => sessionStorage.setItem("mm.late", "1"));
  await page.getByRole("button", { name: "Close" }).click();
  await expect.poll(() => towerCount(page)).toBe(0);
  await expect(panel(page)).toHaveCount(0);
  expect((await marks(page))[1]).not.toContain("mm.late");
});

test("S905-AC16: a lost delete reads not known and keeps the marks", async ({ page }) => {
  await town(page);
  await answerItself(page, "lost");
  await page.goto("/?place=yard");
  await page.evaluate(() => localStorage.setItem("mm.made-up", "1"));
  await openDelete(page);
  await panel(page).getByLabel("Type DELETE").fill("DELETE");
  await panel(page).getByRole("button", { name: "Delete for good" }).click();
  await expect(line(page)).toHaveText("Not known if deleted. Close to reload.");
  expect((await marks(page))[0]).toContain("mm.made-up");
});

test("S905-AC17: the delete step fits a phone, in at most 35 words", { tag: "@phone" }, async ({ page }) => {
  await town(page);
  await page.goto("/?place=yard");
  await openDelete(page);
  await panel(page).getByRole("button", { name: "Save a copy" }).click();
  await expect(line(page)).toHaveText("Copy saved. Keep it private.");
  for (const size of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(size);
    await fits(page);
  }
  expect(await words(page)).toBeLessThanOrEqual(35);
  await test.info().attach("your-data-delete.png", { body: await page.screenshot(), contentType: "image/png" });
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Your data" })).toBeFocused();
});
