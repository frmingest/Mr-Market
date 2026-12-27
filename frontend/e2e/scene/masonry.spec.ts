import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { landWords } from "../../src/places/holding-land/words";
import { MASONRY_GLSL, masonryOf, shadeAt, windowAt } from "../../src/world/masonry";
import type { TowerLookToken } from "../../src/world/towerLooks";
import { expect, test, worldReady } from "../support/fixtures";
import { sampleAnswer } from "../support/walk";

/**
 * S317-AC1, AC2, AC4 and AC7: what a tower is built of, in a browser. The graphics card and masonry.ts must give the same
 * answer at every point, and a company's land must show it: a pattern for a read wall, none for an unread one, and the
 * pattern again after the 3D picture was lost.
 */

const LOOKS: readonly TowerLookToken[] = ["wallBasalt", "wallGranite", "wallBrick", "wallTimber", "wallRotted", "wallNotApplicable", "wallUnsurveyed"];
const SIDE = 200;
/** The patch of wall drawn: one side of a shaft, metres. */
const PATCH = { left: -0.68, low: 0.2, wide: 1.36, tall: 3.4 } as const;
/** Shades are drawn as a share of this, to fit a screen's 0 to 1. */
const BRIGHTEST = 3;

/** Draws the shader's own answer for one look, a point a dot: shade, frame and slit. */
function drawnByCard(page: Page, row: number, dot: number): Promise<number[]> {
  return page.evaluate(
    ({ rule, side, patch, brightest, row, dot }) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = side;
      const gl = canvas.getContext("webgl2", { antialias: false })!;
      const program = gl.createProgram()!;
      const add = (kind: number, text: string) => {
        const s = gl.createShader(kind)!;
        gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${text}`);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "no shader");
        gl.attachShader(program, s);
      };
      add(gl.VERTEX_SHADER, "void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4.0 - 1.0, 0.0, 1.0); }");
      add(
        gl.FRAGMENT_SHADER,
        `out vec4 seen; uniform int row; uniform float dot_; uniform vec4 patch_;\n${rule}
        void main() {
          vec2 at = patch_.xy + gl_FragCoord.xy / ${side}.0 * patch_.zw;
          seen = vec4(shadeAt(row, at.x, at.y, dot_) / ${brightest}.0, windowAt(2.0, at.x, at.y, dot_), 1.0);
        }`,
      );
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.uniform1i(gl.getUniformLocation(program, "row"), row);
      gl.uniform1f(gl.getUniformLocation(program, "dot_"), dot);
      gl.uniform4f(gl.getUniformLocation(program, "patch_"), patch.left, patch.low, patch.wide, patch.tall);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const out = new Uint8Array(side * side * 4);
      gl.readPixels(0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, out);
      return [...out];
    },
    { rule: MASONRY_GLSL, side: SIDE, patch: PATCH, brightest: BRIGHTEST, row, dot },
  );
}

test("S317-AC1, S317-AC4: the graphics card draws the rule's own answer, for every wall, near and far", async ({ page }) => {
  await page.goto("about:blank");
  for (const look of LOOKS) {
    const { row } = masonryOf({ look, height: 4 });
    for (const dot of [0.003, 0.03]) {
      const drawn = await drawnByCard(page, row, dot);
      let off = 0;
      for (let i = 0; i < SIDE * SIDE; i += 1) {
        const across = PATCH.left + (((i % SIDE) + 0.5) / SIDE) * PATCH.wide;
        const up = PATCH.low + ((Math.floor(i / SIDE) + 0.5) / SIDE) * PATCH.tall;
        const { frame, slit } = windowAt(2, across, up, dot);
        const want = [shadeAt(look, across, up, dot) / BRIGHTEST, frame, slit];
        if (want.some((w, k) => Math.abs(drawn[i * 4 + k]! / 255 - w) > 0.02)) off += 1;
      }
      // A point on the very edge of a block may round the other way.
      expect(off / SIDE ** 2, `${look} at ${dot} m a dot`).toBeLessThan(0.002);
    }
  }
});

/** Goes straight onto the first company's land, a great tower whose wall is the word given, as the Plain view's list allows. */
async function onLandOf(page: Page, wall: string, hour = 12): Promise<void> {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
  const [first, ...rest] = sampleAnswer().towers as unknown as Array<{ name: string }>;
  const tower = { ...first!, size: { value: "great", reason: null }, wall: { value: wall, reason: null } };
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sampleAnswer(), towers: [tower, ...rest] } }));
  await page.route(/\/assets\/[^/]+\.glb$/, () => {}); // never answered: the towers need no file
  await page.goto(`/?hour=${hour}`);
  await worldReady(page);
  await page.getByTestId("plain-view-button").click();
  await page.getByRole("button", { name: `${landWords.itsLand}: ${first!.name}` }).click();
  await page.getByTestId("plain-view-button").click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __mm: { place: string } }).__mm.place)).toBe("holding-land");
  await expect(page.getByTestId("place-cover")).toHaveAttribute("data-phase", "idle", { timeout: 30_000 });
  await worldReady(page);
}

/** The keep's shaft on arrival, 1440 by 900: a strip of wall beside the top window, over the scaffold's rails, and that window's middle. */
const STRIP = { x: 694, y: 128, width: 16, height: 32 } as const;
const SLIT = { x: 718, y: 142, width: 4, height: 6 } as const;

/** The mean brightness of a piece of the screen, 0 to 255, and how far its dots stray from it. */
async function brightness(page: Page, clip: typeof STRIP | typeof SLIT): Promise<{ mean: number; stray: number }> {
  const png = (await page.screenshot({ clip })).toString("base64");
  const reader = await page.context().newPage(); // a blank page, so the game's own rules on pictures do not apply
  try {
    return await reader.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [image.width, image.height];
      const pen = canvas.getContext("2d")!;
      pen.drawImage(image, 0, 0);
      const dots = pen.getImageData(0, 0, image.width, image.height).data;
      const grey = Array.from({ length: dots.length / 4 }, (_, i) => (dots[i * 4]! + dots[i * 4 + 1]! + dots[i * 4 + 2]!) / 3);
      const mean = grey.reduce((a, b) => a + b, 0) / grey.length;
      return { mean, stray: Math.sqrt(grey.reduce((a, b) => a + (b - mean) ** 2, 0) / grey.length) };
    }, png);
  } finally {
    await reader.close();
  }
}
const patterned = (page: Page) => expect.poll(async () => (await brightness(page, STRIP)).stray, { message: "the wall shows its pattern" }).toBeGreaterThan(3);

test("S317-AC1, S317-AC7: a company's land shows the pattern and the windows, and again after a lost picture", async ({ page }) => {
  await onLandOf(page, "granite");
  await patterned(page);
  const [slit, wall] = [await brightness(page, SLIT), await brightness(page, STRIP)];
  expect(slit.mean, "a dark slit in a grey wall").toBeLessThan(wall.mean * 0.6);
  await page.evaluate(() => {
    const lose = document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    lose.loseContext();
    setTimeout(() => lose.restoreContext(), 200);
  });
  await expect(page.getByTestId("picture-lost")).not.toBeEmpty();
  await expect(page.getByTestId("picture-lost")).toBeEmpty();
  await patterned(page);
});

test("S317-AC2: the land of a company nobody has read shows a bare wall with no window", async ({ page }) => {
  await onLandOf(page, "unsurveyed");
  const [slit, wall] = [await brightness(page, SLIT), await brightness(page, STRIP)];
  expect(slit.mean, "no slit").toBeGreaterThan(wall.mean * 0.8);
  expect(wall.stray, "no pattern").toBeLessThan(3);
});

test("S318-AC4: at night a rotted tower's windows are lit and its gaps still show beside them", async ({ page }) => {
  await onLandOf(page, "rotted", 22);
  const [slit, wall] = [await brightness(page, SLIT), await brightness(page, STRIP)];
  expect(slit.mean, "a lit window in a dark wall").toBeGreaterThan(wall.mean + 80);
  expect(wall.stray, "boards and gaps, " + wall.stray).toBeGreaterThan(3);
});

test("S318-AC4: at night the tower of a company nobody has read has no lit window", async ({ page }) => {
  await onLandOf(page, "unsurveyed", 22);
  const [slit, wall] = [await brightness(page, SLIT), await brightness(page, STRIP)];
  expect(Math.abs(slit.mean - wall.mean), "one bare wall").toBeLessThan(20);
});
