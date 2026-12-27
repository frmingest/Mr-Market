// S318-AC2, AC4, AC7, AC8: the clock behind the light: when it is read, what it touches, and what a test build does.
import { readdirSync, readFileSync } from "node:fs";
import { MeshStandardMaterial, ShaderLib } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAY, LIGHTS } from "./dayLight";
import { layMasonry, WINDOW_GLOW } from "./masonryMaterial";
import { lightNow, pinnedLight, watchLight } from "./useDayLight";

const page = { hidden: false, tell: () => undefined as void };
let stop: () => void = () => undefined;

beforeEach(() => {
  vi.useFakeTimers();
  page.hidden = false;
  vi.stubGlobal("document", {
    get hidden() {
      return page.hidden;
    },
    addEventListener: (_: string, f: () => void) => (page.tell = f),
    removeEventListener: () => (page.tell = () => undefined),
  });
});
afterEach(() => {
  stop();
  stop = () => undefined;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});
const clock = (h: number, m: number, s = 0) => vi.setSystemTime(new Date(2026, 5, 1, h, m, s));

describe("S318-AC7: it follows the clock without a jump", () => {
  it("S318-AC7: the first picture has the right light, and the light passes minute by minute", () => {
    clock(17, 29, 40);
    expect(lightNow()).toEqual(DAY);
    let told = 0;
    stop = watchLight(() => (told += 1));
    vi.advanceTimersByTime(60_000);
    expect(lightNow().from, "17:30 is still day").toBe("day");
    expect(told).toBe(0);
    for (let m = 1; m <= 30; m += 1) {
      vi.advanceTimersByTime(60_000);
      expect(told, `once a minute, 17:${30 + m}`).toBe(m);
    }
    expect(lightNow()).toMatchObject({ from: "evening", mix: 0 });
    vi.advanceTimersByTime(60 * 60_000);
    expect(told, "nothing is painted again while the light stands").toBe(30);
  });
  it("S318-AC7: a hidden page rests, and the right light is there at once when he comes back", () => {
    clock(12, 0);
    stop = watchLight(() => undefined);
    page.hidden = true;
    page.tell();
    expect(vi.getTimerCount()).toBe(0);
    clock(22, 0);
    expect(lightNow().from).toBe("day");
    page.hidden = false;
    page.tell();
    expect(lightNow().from).toBe("night");
  });
  it("S318-AC7: after a change of the clock the next look has the right light, whole", () => {
    clock(12, 0);
    stop = watchLight(() => undefined);
    clock(19, 0);
    vi.advanceTimersByTime(60_100);
    expect(lightNow()).toMatchObject({ from: "evening", to: "evening", mix: 0 });
  });
  it("S318-AC7: a clock that cannot be read gives day", () => {
    clock(22, 0);
    vi.spyOn(Date.prototype, "getHours").mockReturnValue(Number.NaN);
    expect(lightNow()).toEqual(DAY);
    vi.restoreAllMocks();
  });
  it("S318-AC7: when no part watches, no timer runs", () => {
    clock(12, 0);
    watchLight(() => undefined)();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("S318-AC2: a test sees day whenever it runs", () => {
  it("S318-AC2: a test build pins the hour, and is day with none or a wrong one", () => {
    expect(pinnedLight("?hour=22").from).toBe("night");
    expect(pinnedLight("?hour=0").from).toBe("night");
    expect(pinnedLight("?hour=6").from).toBe("morning");
    for (const bad of ["", "?hour=", "?hour=24", "?hour=-1", "?hour=night", "?hour=1e1"]) expect(pinnedLight(bad), bad).toEqual(DAY);
    clock(22, 0);
    vi.stubEnv("MODE", "e2e");
    vi.stubGlobal("window", { location: { search: "" } });
    expect(lightNow()).toEqual(DAY);
  });
});

describe("S318-AC4: windows glow alike", () => {
  it("S318-AC4: one number lights the slit of every window, and nothing of the tower goes into it", () => {
    const lay = () => {
      const lib = ShaderLib.standard;
      const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
      layMasonry.call(new MeshStandardMaterial(), shader);
      return shader;
    };
    const [a, b] = [lay(), lay()];
    expect(a.uniforms.windowGlow).toBe(WINDOW_GLOW);
    expect(b.uniforms.windowGlow).toBe(WINDOW_GLOW);
    expect(a.fragmentShader).toContain("lit = w.y * windowGlow;");
    expect(a.fragmentShader).toContain("totalEmissiveRadiance += windowLamp * lit;");
    expect([LIGHTS.day.glow, LIGHTS.morning.glow]).toEqual([0, 0]);
  });
});

describe("S318-AC5: labels take no light", () => {
  it("S318-AC5: every label is the page's own text over the picture, never drawn in the 3D scene", () => {
    const src = new URL("../", import.meta.url);
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    for (const f of files) expect(readFileSync(new URL(f, src), "utf8"), f).not.toMatch(/\bSprite\b|CanvasTexture|TextGeometry|<Html|<Text\b/);
  });
});

describe("S318-AC8: the hour is not kept or sent", () => {
  const here = new URL("./", import.meta.url);
  const read = (f: string) => readFileSync(new URL(f, here), "utf8");
  it("S318-AC8: the light's files store, log and send nothing and ask for no place", () => {
    for (const f of ["dayLight.ts", "useDayLight.ts", "Daylight.tsx", "SkyDome.tsx", "stormPaint.ts"]) {
      expect(read(f), f).not.toMatch(/localStorage|sessionStorage|indexedDB|cookie|fetch\(|sendBeacon|console\.|geolocation|from "\.\.\/api/);
    }
  });
  it("S318-AC8: only the sky, the lights and the windows know the hour: no word, price, mood or person", () => {
    const files = readdirSync(new URL("../", here), { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    const users = files.filter((f) => /from "[^"]*\/(useDayLight|dayLight)"/.test(readFileSync(new URL(`../${f}`, here), "utf8")));
    expect(users.map((f) => f.replace(/\\/g, "/")).sort()).toEqual(["world/Daylight.tsx", "world/SkyDome.tsx", "world/stormPaint.ts", "world/useDayLight.ts"]);
    // The clock is read for the light in one place.
    const clocks = files.filter((f) => f.startsWith("world") && /new Date\(\)|Date\.now|getHours|getMinutes/.test(readFileSync(new URL(`../${f}`, here), "utf8")));
    expect(clocks.map((f) => f.replace(/\\/g, "/"))).toEqual(["world/useDayLight.ts"]);
  });
});
