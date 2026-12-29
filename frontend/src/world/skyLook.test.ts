// S309-AC8: the sky dome's shade, its size and the sun's tint (plan decision 1).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { colours } from "../engine/look/gameTokens";
import { LIGHTS } from "./dayLight";
import { CAMERA_FAR, SKY, SUN, skyShade } from "./skyLook";

describe("S309-AC8: a sky overhead and a warm sun", () => {
  it("S309-AC8: the sky is pale at and below the horizon and blue overhead", () => {
    expect(skyShade(0)).toBe(0);
    expect(skyShade(-SKY.radius)).toBe(0);
    expect(skyShade(-10)).toBe(0);
    expect(skyShade(SKY.radius)).toBe(1);
    expect(skyShade(SKY.radius * 2)).toBe(1);
    expect(skyShade(SKY.radius / 2)).toBeCloseTo(0.5 ** SKY.curve, 12);
  });
  it("S309-AC8: shade only rises with height, the same every time, and a bad radius gives the horizon", () => {
    let last = -1;
    for (let y = -20; y <= SKY.radius; y += 5) {
      const s = skyShade(y);
      expect(s).toBeGreaterThanOrEqual(last);
      expect(skyShade(y)).toBe(s);
      last = s;
    }
    expect(skyShade(50, 0)).toBe(0);
    expect(skyShade(50, Number.NaN)).toBe(0);
  });
  it("S309-AC8: the dome stands on the camera and sits inside its far plane", () => {
    expect(SKY.radius).toBeLessThan(CAMERA_FAR);
    const page = readFileSync(new URL("./WorldCanvas.tsx", import.meta.url), "utf8");
    expect(page).toMatch(new RegExp(`far: ${CAMERA_FAR}\\b`));
    const dome = readFileSync(new URL("./SkyDome.tsx", import.meta.url), "utf8");
    expect(dome).toContain("position.copy(camera.position)");
  });
  it("S309-AC8: sky and sun colours are tokens and the sun is 1.5", () => {
    for (const t of [colours.skyTop, colours.skyHorizon, colours.sunWarm]) expect(t).toMatch(/^#[0-9a-f]{6}$/);
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [tr, tg, tb] = hex(colours.skyTop);
    const [hr, hg, hb] = hex(colours.skyHorizon);
    expect(tb).toBeGreaterThan(tr); // blue overhead
    expect(hr + hg + hb).toBeGreaterThan(tr + tg + tb); // paler at the horizon
    const [sr, sg, sb] = hex(colours.sunWarm);
    expect(sr).toBeGreaterThanOrEqual(sg);
    expect(sg).toBeGreaterThan(sb); // warm: a little yellow
    expect(SUN.intensity).toBe(1.5);
    // By day the lights hold these; at other hours S318 gives them. Daylight.tsx draws them in the yard and on a land (S103).
    expect(LIGHTS.day).toMatchObject({ sun: "sunWarm", top: "skyTop", low: "skyHorizon", power: SUN.intensity, at: [8, 14, 6] });
    const light = readFileSync(new URL("./Daylight.tsx", import.meta.url), "utf8");
    expect(light).toContain("paintLight(light, shade");
    const scene = readFileSync(new URL("./YardScene.tsx", import.meta.url), "utf8");
    expect(scene).toContain("<Daylight shadowMapSize={shadowMapSize} />");
    expect(scene).toContain("<SkyDome />");
  });
  it("S309-AC8: the sky reads no town, mood or clock", () => {
    for (const f of ["./skyLook.ts", "./SkyDome.tsx"]) {
      const src = readFileSync(new URL(f, import.meta.url), "utf8");
      expect(src).not.toMatch(/Date|cart|tower|mood|Math\.random|useWorld/i);
    }
  });
});
