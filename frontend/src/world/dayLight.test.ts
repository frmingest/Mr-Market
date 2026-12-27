// S318-AC1, AC2, AC3, AC6, AC7: the four lights, the mixing between them, and the storm as a share of the light.
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, HemisphereLight } from "three";
import { describe, expect, it } from "vitest";
import { colours } from "../engine/look/gameTokens";
import { DAY, lightAt, LIGHTS, type LightColour, type LightName, MINUTES } from "./dayLight";
import { SKY } from "./skyLook";
import { paintCorners, paintDome, paintLight } from "./stormPaint";

const at = (h: number, m = 0) => lightAt(h * 60 + m);
const lum = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/** The light as it is painted: colours and strengths, in a given shade of storm. */
function painted(minutes: number, storm = 0) {
  const light = lightAt(minutes);
  const [background, hemi, sun, tint] = [new Color(), new HemisphereLight(), new DirectionalLight(), new Color()];
  paintLight(light, storm, background, hemi, sun);
  paintDome(storm, tint);
  // A dome of two corners: the horizon, and straight overhead.
  const dome = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array([SKY.radius, 0, 0, 0, SKY.radius, 0]), 3)).setAttribute("color", new BufferAttribute(new Float32Array(6), 3));
  paintCorners(light, dome);
  const [low, top] = [0, 1].map((i) => new Color().fromBufferAttribute(dome.getAttribute("color") as BufferAttribute, i)) as [Color, Color];
  return { light, background, hemi, sun, tint, low, top };
}

describe("S318-AC1: four lights through the day", () => {
  it("S318-AC1: each light holds from its hour until 30 minutes before the next", () => {
    const holds: Array<[LightName, number, number]> = [["morning", 360, 450], ["day", 480, 1050], ["evening", 1080, 1230], ["night", 1260, MINUTES - 1], ["night", 0, 330]];
    for (const [name, from, to] of holds) {
      for (let m = from; m <= to; m += 1) {
        const l = lightAt(m);
        expect([l.from, l.to, l.mix], `${name} at ${m}`).toEqual([name, name, 0]);
        expect([l.hemi, l.power, l.glow, l.at], `${name} at ${m}`).toEqual([LIGHTS[name].hemi, LIGHTS[name].power, LIGHTS[name].glow, LIGHTS[name].at]);
      }
    }
  });
  it("S318-AC1: in the 30 minutes before a change it passes evenly into the next", () => {
    const turns: Array<[number, LightName, LightName]> = [[360, "night", "morning"], [480, "morning", "day"], [1080, "day", "evening"], [1260, "evening", "night"]];
    for (const [edge, from, to] of turns) {
      for (let left = 29; left >= 1; left -= 1) {
        const l = lightAt(edge - left);
        expect([l.from, l.to]).toEqual([from, to]);
        expect(l.mix).toBeCloseTo((30 - left) / 30, 12);
      }
    }
  });
});

describe("S318-AC2: day is today's yard", () => {
  it("S318-AC2: from 08:00 to 17:30 every colour and strength is as before, and no window glows", () => {
    for (const m of [480, 720, 1050]) {
      const p = painted(m);
      expect(p.background.equals(new Color(colours.sky))).toBe(true);
      expect(p.hemi.color.equals(new Color(colours.sky)) && p.hemi.groundColor.equals(new Color(colours.ground)) && p.sun.color.equals(new Color(colours.sunWarm))).toBe(true);
      expect([p.hemi.intensity, p.sun.intensity, p.light.glow]).toEqual([0.9, 1.5, 0]);
      expect(p.sun.position.toArray()).toEqual([8, 14, 6]);
      expect([LIGHTS.day.top, LIGHTS.day.low]).toEqual(["skyTop", "skyHorizon"]);
    }
  });
  it("S318-AC2: a storm by day is today's storm", () => {
    const p = painted(720, 1);
    const near = (c: Color, token: keyof typeof colours) => new Color(colours[token]).toArray().forEach((v, i) => expect(c.toArray()[i]).toBeCloseTo(v, 12));
    near(p.background, "stormSky");
    near(p.hemi.color, "stormSky");
    near(p.hemi.groundColor, "stormGround");
    near(p.sun.color, "stormSun");
    near(p.tint, "stormTint");
    expect(p.hemi.intensity).toBeCloseTo(0.8, 12);
    expect(p.sun.intensity).toBeCloseTo(0.65, 12);
  });
});

describe("S318-AC3: evening, night and morning", () => {
  const colour = (n: LightName, k: LightColour) => new Color(colours[LIGHTS[n][k]]);
  /** How high the sun stands: its height over its distance along the ground. */
  const height = (n: LightName) => LIGHTS[n].at[1] / Math.hypot(LIGHTS[n].at[0], LIGHTS[n].at[2]);
  it("S318-AC3: the evening is warm and its sun low, on the other side from the morning's", () => {
    const [sun, low] = [colour("evening", "sun"), colour("evening", "low")];
    for (const c of [sun, low]) expect(c.r).toBeGreaterThan(c.b * 1.5);
    expect(height("evening")).toBeLessThan(height("day") * 0.6);
    expect(Math.sign(LIGHTS.evening.at[0])).toBe(-Math.sign(LIGHTS.morning.at[0]));
  });
  it("S318-AC3: the night is blue and dimmer than the day", () => {
    for (const k of ["sky", "sun", "top", "low"] as const) expect(colour("night", k).b, k).toBeGreaterThan(colour("night", k).r);
/** What falls on open ground: the soft light, and the sun's share at its height. */
    const strength = (n: LightName) => lum(colour(n, "sky")) * LIGHTS[n].hemi + (lum(colour(n, "sun")) * LIGHTS[n].power * LIGHTS[n].at[1]) / Math.hypot(...LIGHTS[n].at);
    expect(strength("night")).toBeLessThan(strength("day") * 0.6);
    expect(LIGHTS.night.power, "the moon still throws a shadow").toBeGreaterThan(0.5);
  });
  it("S318-AC3: the morning is paler than the evening, and its sun is low", () => {
    const spread = (c: Color) => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    expect(spread(colour("morning", "sun"))).toBeLessThan(spread(colour("evening", "sun")));
    expect(height("morning")).toBeLessThan(height("day") * 0.6);
  });
  it("S318-AC3: in every light the sky rises from pale to deep", () => {
    for (const n of Object.keys(LIGHTS) as LightName[]) expect(lum(colour(n, "low")), n).toBeGreaterThan(lum(colour(n, "top")) * 1.5);
  });
});

describe("S318-AC4: windows glow", () => {
  it("S318-AC4: in the evening and at night only, passing with the light", () => {
    expect(LIGHTS.evening.glow).toBeGreaterThan(0);
    expect(LIGHTS.night.glow).toBeGreaterThan(0);
    expect([LIGHTS.morning.glow, LIGHTS.day.glow]).toEqual([0, 0]);
    expect(at(17, 45).glow).toBeCloseTo(LIGHTS.evening.glow / 2, 12);
    expect(at(5, 45).glow).toBeCloseTo(LIGHTS.night.glow / 2, 12);
  });
});

describe("S318-AC6: a storm darkens every light", () => {
  it("S318-AC6: sky, sun and soft light are darker, more so as it grows, and come back exactly", () => {
    for (const m of [0, 390, 720, 1100, 1065, 1245]) {
      const total = (p: ReturnType<typeof painted>) => [lum(p.background), lum(p.hemi.color) * p.hemi.intensity, lum(p.hemi.groundColor) * p.hemi.intensity, lum(p.sun.color) * p.sun.intensity, lum(p.tint)];
      let last = total(painted(m));
      for (const shade of [0.25, 0.5, 0.75, 1]) {
        const now = total(painted(m, shade));
        now.forEach((v, i) => expect(v, `${m} at ${shade}, part ${i}`).toBeLessThan(last[i]!));
        last = now;
      }
      const p = painted(m, 1);
      paintLight(p.light, 0, p.background, p.hemi, p.sun);
      const clear = painted(m);
      expect(p.background.equals(clear.background) && p.sun.color.equals(clear.sun.color)).toBe(true);
      expect([p.hemi.intensity, p.sun.intensity]).toEqual([clear.hemi.intensity, clear.sun.intensity]);
    }
  });
});

describe("S318-AC7: it follows the clock without a jump", () => {
  it("S318-AC7: one minute moves every colour and strength by at most a tenth of the way, all day long", () => {
    for (let m = 0; m < MINUTES; m += 1) {
      const [a, b] = [painted(m), painted((m + 1) % MINUTES)];
      const change = a.light.mix > 0 ? a.light : b.light; // the last minute of a change ends in a light of its own
      const [from, to] = [LIGHTS[change.from], LIGHTS[change.to]];
      const crosses = Math.sign(from.at[0]) !== Math.sign(to.at[0]);
      const small = (x: number, y: number, one: number, two: number, what: string) => expect(Math.abs(x - y), `${what} at ${m}`).toBeLessThanOrEqual(Math.abs(one - two) / 10 + 1e-7);
      small(a.light.hemi, b.light.hemi, from.hemi, to.hemi, "soft light");
      small(a.light.glow, b.light.glow, from.glow, to.glow, "glow");
      if (crosses) expect(Math.abs(a.light.power - b.light.power), `sun at ${m}`).toBeLessThanOrEqual(Math.max(from.power, to.power) / 10);
      else small(a.light.power, b.light.power, from.power, to.power, "sun");
      const seen = [["sky", a.background, b.background], ["ground", a.hemi.groundColor, b.hemi.groundColor], ["sun", a.sun.color, b.sun.color], ["low", a.low, b.low], ["top", a.top, b.top]] as const;
      for (const [k, x, y] of seen) {
        const [one, two] = [new Color(colours[from[k]]).toArray(), new Color(colours[to[k]]).toArray()];
        x.toArray().forEach((v, i) => small(v, y.toArray()[i]!, one[i]!, two[i]!, k));
      }
    }
  });
  it("S318-AC7: the sun changes side twice a day, and only at a tenth of the weaker light or less", () => {
    let sides = 0;
    for (let m = 0; m < MINUTES; m += 1) {
      const [a, b] = [lightAt(m), lightAt((m + 1) % MINUTES)];
      if (Math.sign(a.at[0]) === Math.sign(b.at[0])) continue;
      sides += 1;
      expect(b.power, `at ${m}`).toBeLessThanOrEqual(Math.min(LIGHTS[b.from].power, LIGHTS[b.to].power) / 10 + 1e-9);
    }
    expect(sides).toBe(2);
  });
  it("S318-AC7: a clock that cannot be read gives day", () => {
    for (const bad of [Number.NaN, -1, MINUTES, 12.5, Number.POSITIVE_INFINITY]) expect(lightAt(bad)).toEqual(DAY);
    expect(DAY).toEqual(at(12));
  });
});
