import { describe, it, expect } from "vitest";
import { buildHook, installHook, readFailFlag, type HookSource } from "./testHook";

const src = (over: Partial<HookSource> = {}): HookSource => ({
  ready: () => true,
  place: () => "practice-yard",
  stats: () => ({ draws: 19, triangles: 4200 }),
  position: () => ({ x: 1, z: 2 }),
  height: () => 0.5,
  activeLoops: () => 0,
  towerCount: () => 30,
  models: () => "drawn",
  view: () => ({ yaw: 0, pitch: 0.45, distance: 7 }),
  cart: () => "glum",
  card: () => "open",
  ...over,
});

describe("testHook", () => {
  it("S301-AC8: reports ready, place, stats, position and active loops", () => {
    const h = buildHook(src());
    expect(h.ready).toBe(true);
    expect(h.place).toBe("practice-yard");
    expect(h.stats()).toEqual({ draws: 19, triangles: 4200 });
    expect(h.position()).toEqual({ x: 1, z: 2 });
    expect(h.activeLoops()).toBe(0);
  });
  it("S301-AC8: ready follows the source, not a copy taken at build time", () => {
    let r = false;
    const h = buildHook(src({ ready: () => r }));
    expect(h.ready).toBe(false);
    r = true;
    expect(h.ready).toBe(true);
  });
  it("S301-AC8: the hook is frozen and refuses writes to all eighteen keys (S302 adds towerCount, S303 models, S101 cart, S304 view, S105 card, S107 knocked, S311 height, S104 whyMarks, S312 resting, S109 market, S103 memory, S110 library, S112 marks)", () => {
    const h = buildHook(src());
    expect(Object.isFrozen(h)).toBe(true);
    expect(Object.keys(h).sort()).toEqual(["activeLoops", "card", "cart", "height", "knocked", "library", "market", "marks", "memory", "models", "place", "position", "ready", "resting", "stats", "towerCount", "view", "whyMarks"]);
    for (const k of ["ready", "place", "stats", "position", "activeLoops", "towerCount", "models", "cart", "card", "view", "knocked", "height", "whyMarks", "resting", "market", "memory", "library", "marks"]) {
      expect(() => {
        (h as unknown as Record<string, unknown>)[k] = 1;
      }).toThrow();
    }
    expect(() => {
      (h as unknown as Record<string, unknown>).extra = 1;
    }).toThrow();
  });
  it("S301-AC8: position is a fresh copy; changing it never moves the figure", () => {
    const real = { x: 1, z: 2 };
    const h = buildHook(src({ position: () => real }));
    const p = h.position() as { x: number };
    expect(() => {
      p.x = 99;
    }).toThrow();
    expect(real.x).toBe(1);
    expect(h.position()).not.toBe(h.position());
    expect(Object.isFrozen(h.position())).toBe(true);
  });
  it("S301-AC8: stats is a fresh copy and unknown stays unknown (null, never 0)", () => {
    const h = buildHook(src({ stats: () => null }));
    expect(h.stats()).toBeNull();
    const h2 = buildHook(src());
    expect(h2.stats()).not.toBe(h2.stats());
  });
  it("S301-AC8: a bad position from the source is refused, not passed on as numbers", () => {
    const h = buildHook(src({ position: () => ({ x: NaN, z: 0 }) }));
    expect(h.position()).toBeNull();
  });
  it("S109-AC7: market gives two counts; a missing source or a bad count is unknown (null), never a passing 0", () => {
    expect(buildHook(src({ market: () => ({ stalls: 3, boards: 2 }) })).market()).toEqual({ stalls: 3, boards: 2 });
    expect(buildHook(src()).market()).toBeNull();
    expect(buildHook(src({ market: () => ({ stalls: 3, boards: NaN }) })).market()).toBeNull();
  });
  it("S110-AC2: library gives two counts; a missing source or a bad count is unknown (null), never a passing 0", () => {
    expect(buildHook(src({ library: () => ({ places: 3, books: 2 }) })).library()).toEqual({ places: 3, books: 2 });
    expect(buildHook(src()).library()).toBeNull();
    expect(buildHook(src({ library: () => ({ places: NaN, books: 2 }) })).library()).toBeNull();
  });
  it("S112-AC10: marks gives five counts; a missing source or a bad count is unknown (null), never a passing 0", () => {
    const five = { ravens: 1, wide: 2, narrow: 3, ditch: 4, posts: 5 };
    expect(buildHook(src({ marks: () => five })).marks()).toEqual(five);
    expect(buildHook(src()).marks()).toBeNull();
    expect(buildHook(src({ marks: () => ({ ...five, posts: NaN }) })).marks()).toBeNull();
  });
  it("S104-AC6, S108-AC2: whyMarks gives three counts; a missing source or a bad count is unknown (null), never a passing 0", () => {
    expect(buildHook(src({ whyMarks: () => ({ poles: 30, flags: 2, seals: 1 }) })).whyMarks()).toEqual({ poles: 30, flags: 2, seals: 1 });
    expect(buildHook(src()).whyMarks()).toBeNull();
    expect(buildHook(src({ whyMarks: () => ({ poles: NaN, flags: 0, seals: 0 }) })).whyMarks()).toBeNull();
    expect(buildHook(src({ whyMarks: () => ({ poles: 1, flags: 0, seals: NaN }) })).whyMarks()).toBeNull();
  });
  it("S311-AC2: height is the source's metres; a bad or missing one is unknown (null), never a passing 0", () => {
    expect(buildHook(src()).height()).toBe(0.5);
    expect(buildHook(src({ height: () => NaN })).height()).toBeNull();
    expect(buildHook(src({ height: undefined })).height()).toBeNull();
  });
  it("S301-AC8: a bad loop count is unknown (null), never a passing 0", () => {
    expect(buildHook(src({ activeLoops: () => NaN })).activeLoops()).toBeNull();
    expect(buildHook(src({ activeLoops: () => -1 })).activeLoops()).toBeNull();
    expect(buildHook(src({ activeLoops: () => 2 })).activeLoops()).toBe(2);
  });
  it("S301-AC8: holds no fact: only counters and ids, numbers and status ids", () => {
    const h = buildHook(src());
    expect(
      JSON.stringify({ s: h.stats(), p: h.position(), l: h.activeLoops(), pl: h.place, r: h.ready, t: h.towerCount(), m: h.models(), c: h.cart(), d: h.card(), v: h.view(), k: h.knocked(), y: h.height(), z: h.resting() }),
    ).not.toMatch(/holding|price|value|owner/i);
  });
  it("S310-AC7: view is a frozen copy in radians and metres; changing it never turns the camera", () => {
    const real = { yaw: 0.2, pitch: 0.45, distance: 7 };
    const h = buildHook(src({ view: () => real }));
    const v = h.view() as { yaw: number };
    expect(v).toEqual({ yaw: 0.2, pitch: 0.45, distance: 7 });
    expect(Object.isFrozen(v)).toBe(true);
    expect(() => {
      v.yaw = 99;
    }).toThrow();
    expect(real.yaw).toBe(0.2);
  });
  it("S310-AC7: a view part that is not a finite number makes the whole view unknown (null)", () => {
    for (const bad of [{ yaw: NaN, pitch: 0.45, distance: 7 }, { yaw: 0, pitch: Infinity, distance: 7 }, { yaw: 0, pitch: 0.45, distance: NaN }]) {
      expect(buildHook(src({ view: () => bad })).view()).toBeNull();
    }
  });
  it("S101-AC1: cart is one of the eight look ids; anything else, or no source, reads as none", () => {
    expect(buildHook(src()).cart()).toBe("glum");
    for (const l of ["gloomy", "glum", "cheery", "giddy", "masked", "asleep", "empty", "unreachable"]) expect(buildHook(src({ cart: () => l })).cart()).toBe(l);
    expect(buildHook(src({ cart: () => "Pip's Lemonade" })).cart()).toBe("none");
    expect(buildHook(src({ cart: undefined })).cart()).toBe("none");
  });
  it("S105-AC1: card is none, open or answered; anything else, or no source, reads as none", () => {
    for (const s of ["none", "open", "answered"]) expect(buildHook(src({ card: () => s })).card()).toBe(s);
    expect(buildHook(src({ card: () => "Gloomy" })).card()).toBe("none");
    expect(buildHook(src({ card: undefined })).card()).toBe("none");
  });
  it("S303-AC12: models is loading, drawn or failed; a broken source reads as loading, never drawn", () => {
    expect(buildHook(src()).models()).toBe("drawn");
    expect(buildHook(src({ models: () => "failed" })).models()).toBe("failed");
    expect(buildHook(src({ models: () => "nonsense" })).models()).toBe("loading");
    expect(buildHook(src({ models: () => undefined as unknown as string })).models()).toBe("loading");
  });
  it("S302-AC11: the tower count is a whole number of towers or unknown (null)", () => {
    expect(buildHook(src()).towerCount()).toBe(30);
    expect(buildHook(src({ towerCount: () => null })).towerCount()).toBeNull();
    expect(buildHook(src({ towerCount: () => 1.5 })).towerCount()).toBeNull();
    expect(buildHook(src({ towerCount: () => -1 })).towerCount()).toBeNull();
  });
  it("S103-AC1: place follows the source, so the hook names the land the hero stands on", () => {
    let at = "practice-yard";
    const h = buildHook(src({ place: () => at }));
    at = "holding-land";
    expect(h.place).toBe("holding-land");
  });
  it("S103-AC14: memory is two counts, or unknown (null) before a frame or with no source, never a passing 0", () => {
    const h = buildHook(src({ memory: () => ({ geometries: 40, textures: 3 }) }));
    expect(h.memory()).toEqual({ geometries: 40, textures: 3 });
    expect(Object.isFrozen(h.memory())).toBe(true);
    expect(buildHook(src({ memory: () => ({ geometries: -1, textures: -1 }) })).memory()).toBeNull();
    expect(buildHook(src()).memory()).toBeNull();
  });
  it("S301-AC8: installs as window.__mm, not writable, not configurable, not replaceable", () => {
    const w = {} as Record<string, unknown>;
    const h = buildHook(src());
    installHook(w, h);
    expect(w.__mm).toBe(h);
    expect(() => {
      w.__mm = {};
    }).toThrow();
    expect(() => installHook(w, h)).toThrow();
    expect(Object.getOwnPropertyDescriptor(w, "__mm")?.configurable).toBe(false);
  });
});

describe("readFailFlag", () => {
  it("S301-AC14: ?mmFail=start asks for a failed start", () => {
    expect(readFailFlag("?mmFail=start")).toBe("start");
  });
  it("S301-AC14: nothing, empty or another value is no failure", () => {
    expect(readFailFlag("")).toBeNull();
    expect(readFailFlag("?mmFail=")).toBeNull();
    expect(readFailFlag("?mmFail=other")).toBeNull();
    expect(readFailFlag("?debug")).toBeNull();
  });
  it("S312-AC5: resting is a plain yes or no, and no when the source has none", () => {
    expect(buildHook(src({ resting: () => true })).resting()).toBe(true);
    expect(buildHook(src({ resting: () => false })).resting()).toBe(false);
    expect(buildHook(src({ resting: undefined })).resting()).toBe(false);
  });

  it("S107-AC6: knocked is the open card's tower id, or null when none is open or the source has none", () => {
    expect(buildHook(src({ knocked: () => "pip" })).knocked()).toBe("pip");
    expect(buildHook(src({ knocked: () => null })).knocked()).toBeNull();
    expect(buildHook(src({ knocked: () => "" })).knocked()).toBeNull();
    expect(buildHook(src({ knocked: undefined })).knocked()).toBeNull();
  });
});
