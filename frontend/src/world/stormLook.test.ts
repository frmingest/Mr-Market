// S111-AC3: the storm in the yard: the light and the sky darken, rain falls, nothing else is touched.
import { readFileSync } from "node:fs";
import { Color, DirectionalLight, HemisphereLight } from "three";
import { describe, expect, it } from "vitest";
import { colours } from "../engine/look/gameTokens";
import { DAY } from "./dayLight";
import { SUN } from "./skyLook";
import { easeStorm, EASE_SECONDS, RAIN, rainDrop, rainFalls, rainStreaks, stormShader } from "./stormLook";
import { paintDome, paintLight } from "./stormPaint";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

function lights() {
  return { background: new Color(colours.sky), hemi: new HemisphereLight(colours.sky, colours.ground, 0.9), sun: new DirectionalLight(colours.sunWarm, SUN.intensity) };
}
const bright = (c: Color) => c.r + c.g + c.b;

describe("S111-AC3: the sky darkens", () => {
  it("S111-AC3: it takes under a second, both ways", () => {
    expect(EASE_SECONDS).toBeLessThan(1);
    let a = 0;
    for (let i = 0; i < 9; i += 1) a = easeStorm(a, true, 0.1, false);
    expect(a).toBe(1);
    for (let i = 0; i < 9; i += 1) a = easeStorm(a, false, 0.1, false);
    expect(a).toBe(0);
  });

  it("S111-AC3: it eases, and a bad frame time moves nothing", () => {
    expect(easeStorm(0, true, 0.2, false)).toBeCloseTo(0.25, 12);
    for (const dt of [0, -1, Number.NaN]) expect(easeStorm(0.5, true, dt, false)).toBe(0.5);
  });

  it("S111-AC3: under reduced motion, or unknown, the sky changes at once", () => {
    for (const reduced of [true, undefined]) {
      expect(easeStorm(0, true, 0.016, reduced)).toBe(1);
      expect(easeStorm(1, false, 0.016, reduced)).toBe(0);
    }
  });

  it("S111-AC3: with no storm the light and the sky are exactly today's", () => {
    const l = lights();
    const was = lights();
    paintLight(DAY, 1, l.background, l.hemi, l.sun);
    paintLight(DAY, 0, l.background, l.hemi, l.sun);
    expect(l.background.equals(was.background)).toBe(true);
    expect(l.hemi.color.equals(was.hemi.color)).toBe(true);
    expect(l.hemi.groundColor.equals(was.hemi.groundColor)).toBe(true);
    expect(l.sun.color.equals(was.sun.color)).toBe(true);
    expect([l.hemi.intensity, l.sun.intensity]).toEqual([0.9, SUN.intensity]);
    const tint = new Color(0, 0, 0);
    paintDome(0, tint);
    expect(tint.toArray()).toEqual([1, 1, 1]);
  });

  it("S111-AC3: in a storm every one of them is darker, and the yard can still be seen", () => {
    const l = lights();
    const was = lights();
    paintLight(DAY, 1, l.background, l.hemi, l.sun);
    expect(bright(l.background)).toBeLessThan(bright(was.background));
    expect(bright(l.hemi.color)).toBeLessThan(bright(was.hemi.color));
    expect(bright(l.sun.color)).toBeLessThan(bright(was.sun.color));
    expect(l.hemi.intensity).toBeLessThan(was.hemi.intensity);
    expect(l.sun.intensity).toBeLessThan(was.sun.intensity);
    expect(l.hemi.intensity).toBeGreaterThan(0.4);
    const tint = new Color();
    paintDome(1, tint);
    expect(bright(tint)).toBeLessThan(2);
    expect(bright(tint)).toBeGreaterThan(0.2);
  });

  it("S111-AC3, S111-AC6: a storm darkens the light, and ending it, half-way or not, brings today's light back exactly", () => {
    for (const frames of [3, 60]) {
      const l = lights();
      const was = lights();
      let paints = 0;
      const step = stormShader((shade) => {
        paints += 1;
        paintLight(DAY, shade, l.background, l.hemi, l.sun);
      });
      step(false, 0.016, false);
      expect(paints, "nothing is painted under a clear sky").toBe(0);
      for (let i = 0; i < frames; i += 1) step(true, 0.016, false);
      expect(l.sun.intensity).toBeLessThan(was.sun.intensity);
      for (let i = 0; i < 60; i += 1) step(false, 0.016, false);
      expect(l.background.equals(was.background)).toBe(true);
      expect(l.hemi.color.equals(was.hemi.color) && l.hemi.groundColor.equals(was.hemi.groundColor) && l.sun.color.equals(was.sun.color)).toBe(true);
      expect([l.hemi.intensity, l.sun.intensity]).toEqual([was.hemi.intensity, was.sun.intensity]);
      const done = paints;
      step(false, 0.016, false);
      expect(paints, "and then it rests").toBe(done);
    }
  });

  it("S111-AC3: a part that is not there yet is skipped", () => {
    expect(() => paintLight(DAY, 1, null, null, null)).not.toThrow();
  });
});

describe("S111-AC3: rain falls", () => {
  it("S111-AC3: 220 streaks ahead of the camera, the same every time", () => {
    const streaks = rainStreaks(1.6);
    expect(streaks).toHaveLength(220);
    expect(rainStreaks(1.6)).toEqual(streaks);
    for (const [x, , z] of streaks) {
      expect(z).toBeLessThanOrEqual(-RAIN.near);
      expect(z).toBeGreaterThanOrEqual(-RAIN.far);
      expect(Math.abs(x)).toBeLessThanOrEqual(RAIN.far * 1.6);
    }
  });

  it("S111-AC3: a tall phone keeps them in its narrow view", () => {
    const wide = Math.max(...rainStreaks(1.6).map(([x]) => Math.abs(x)));
    const tall = Math.max(...rainStreaks(390 / 844).map(([x]) => Math.abs(x)));
    expect(tall).toBeLessThan(wide / 2);
    for (const bad of [Number.NaN, 0, -1]) expect(rainStreaks(bad)).toEqual(rainStreaks(1));
  });

  it("S111-AC3: one move repeats without a jump: every streak has a twin one period above", () => {
    const streaks = rainStreaks(1.6);
    streaks.slice(0, 110).forEach(([x, y, z], i) => expect(streaks[110 + i]).toEqual([x, y + RAIN.period, z]));
    expect(rainDrop(0)).toBe(-0);
    expect(rainDrop(RAIN.period / RAIN.speed / 2)).toBeCloseTo(-RAIN.period / 2, 9);
    expect(rainDrop(1000)).toBeGreaterThan(-RAIN.period);
    expect(rainDrop(1000)).toBeLessThanOrEqual(0);
    expect(rainDrop(Number.NaN)).toBe(0);
  });

  it("S111-AC3: no rain without a storm, under reduced motion or when that is unknown", () => {
    expect(rainFalls(true, false)).toBe(true);
    expect(rainFalls(false, false)).toBe(false);
    expect(rainFalls(true, true)).toBe(false);
    expect(rainFalls(true, undefined)).toBe(false);
  });
});

describe("S111-AC3: no tower moves", () => {
  it("S111-AC3: towers, flags, people and Mr Market are never told of a storm", () => {
    for (const f of ["./Towers.tsx", "./WhyMarks.tsx", "./People.tsx", "./MrMarket.tsx", "./Walker.tsx", "./Dressing.tsx", "./towerLayout.ts", "./cartLogic.ts"]) expect(read(f), f).not.toMatch(/storm/i);
  });
  it("S111-AC3: in the yard the storm reaches the light, the sky and the rain only", () => {
    const scene = read("./YardScene.tsx");
    expect(scene).toContain("<StormContext.Provider value={storm}>");
    expect(scene).toContain("rainFalls(storm, reducedMotion())");
    for (const f of ["./Daylight.tsx", "./SkyDome.tsx"]) expect(read(f), f).toContain("useStormShade(");
  });
  it("S111-AC3: no cloud is drawn, and the storm reads no town, price or mood", () => {
    for (const f of ["./stormLook.ts", "./stormPaint.ts", "./Rain.tsx", "./useStormShade.ts"]) {
      expect(read(f), f).not.toMatch(/rainCloud|crier|tower|mood|price|Math\.random|Date/);
    }
  });
});
