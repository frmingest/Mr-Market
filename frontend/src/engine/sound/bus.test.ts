import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBus, watchPage } from "./bus";
import { FakeAudio, type FakeNode } from "./fakeAudio";
import { CUES, FADE_S, MASTER_LIMIT, WIND } from "./soundPlan";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function rig(make?: () => FakeAudio) {
  const made: FakeAudio[] = [];
  const bus = createBus(() => {
    const ctx = make ? make() : new FakeAudio();
    made.push(ctx);
    return ctx as unknown as AudioContext;
  });
  return { bus, made };
}

/** The wind's own gain: the one the looped noise passes through after its filter. */
const windGain = (ctx: FakeAudio) => ctx.nodes.find((n) => n.loop)!.to!.to!.gain;
/** The gain everything passes through, which turning off and a hidden page fade. */
const master = (ctx: FakeAudio) => ctx.nodes.find((n) => n.to?.kind === "limit")!.gain;

describe("silent until asked", () => {
  it("S315-AC1: no audio context until a press; cues and places make none", () => {
    const { bus, made } = rig();
    bus.outdoors(true);
    for (const c of CUES) bus.cue(c);
    bus.hidden(true);
    bus.hidden(false);
    bus.end();
    expect(made).toHaveLength(0);
    expect(bus.state()).toBe("off");
  });
  it("S315-AC1: on is not remembered: a new load starts off", async () => {
    const first = rig();
    await first.bus.toggle();
    expect(first.bus.state()).toBe("on");
    expect(rig().bus.state()).toBe("off");
  });
});

describe("on and off", () => {
  it("S315-AC2: a press starts sound, the same again fades it out within a quarter second", async () => {
    const { bus, made } = rig();
    const seen: string[] = [];
    bus.subscribe(() => seen.push(bus.state()));
    await bus.toggle();
    expect(made[0].state).toBe("running");
    made[0].currentTime = 5;
    bus.cue("land");
    const ringing = made[0].strikes[0];
    await bus.toggle();
    expect(seen).toEqual(["on", "off"]);
    expect(master(made[0]).set.at(-1)).toEqual([0, 5 + FADE_S]);
    expect(FADE_S).toBeLessThanOrEqual(0.25);
    expect(ringing.stopped).toBeLessThanOrEqual(5 + FADE_S);
    vi.advanceTimersByTime(250);
    expect(made[0].state).toBe("suspended");
    await bus.toggle();
    expect(made).toHaveLength(1);
    expect(made[0].state).toBe("running");
  });
  it("S315-AC10: with sound off a cue makes nothing", async () => {
    const { bus, made } = rig();
    await bus.toggle();
    await bus.toggle();
    const before = made[0].nodes.length;
    bus.cue("knock");
    expect(made[0].nodes).toHaveLength(before);
  });
  it("S315-AC10: each cue plays once; a knock is two raps in one voice", async () => {
    const { bus, made } = rig();
    await bus.toggle();
    bus.cue("page");
    expect(made[0].strikes).toHaveLength(1);
    bus.cue("knock");
    expect(made[0].strikes).toHaveLength(3);
  });
  it("S315-AC10: a fifth cue at once is dropped, not queued", async () => {
    const { bus, made } = rig();
    await bus.toggle();
    for (let i = 0; i < 6; i += 1) bus.cue("land");
    expect(made[0].strikes).toHaveLength(4);
    made[0].currentTime = 1;
    vi.advanceTimersByTime(1000);
    expect(made[0].strikes).toHaveLength(4);
    bus.cue("land");
    expect(made[0].strikes).toHaveLength(5);
  });
  it("S315-AC10: outdoors said before sound is on starts the wind with it; indoors stops it", async () => {
    const { bus, made } = rig();
    bus.outdoors(true);
    await bus.toggle();
    expect(windGain(made[0]).value).toBe(WIND.level);
    bus.outdoors(false);
    expect(windGain(made[0]).value).toBe(0);
    bus.outdoors(true);
    expect(windGain(made[0]).value).toBe(WIND.level);
    await bus.toggle();
    bus.outdoors(false); // the Plain view, while off
    await bus.toggle();
    expect(windGain(made[0]).value).toBe(0);
  });
  it("S315-AC10: a new walker that arrives before the old one goes keeps the wind", async () => {
    const { bus, made } = rig();
    await bus.toggle();
    bus.outdoors(true);
    bus.outdoors(true);
    bus.outdoors(false);
    expect(windGain(made[0]).value).toBe(WIND.level);
  });
});

describe("a hidden page", () => {
  function page() {
    const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
    const win = new EventTarget();
    const see = (state: "visible" | "hidden") => {
      doc.visibilityState = state;
      doc.dispatchEvent(new Event("visibilitychange"));
    };
    return { doc, win, see };
  }
  it("S315-AC5: hidden is silent within a quarter second and goes on when he is back", async () => {
    const { bus, made } = rig();
    const { doc, win, see } = page();
    watchPage(bus, doc, win);
    await bus.toggle();
    made[0].currentTime = 3;
    see("hidden");
    expect(master(made[0]).set.at(-1)).toEqual([0, 3 + FADE_S]);
    bus.cue("land");
    expect(made[0].strikes).toHaveLength(0);
    vi.advanceTimersByTime(250);
    expect(made[0].state).toBe("suspended");
    expect(bus.state()).toBe("on");
    see("visible");
    await vi.runAllTimersAsync();
    expect(made[0].state).toBe("running");
    expect(master(made[0]).value).toBe(1);
  });
  it("S315-AC5: a page that is only unfocused plays on", async () => {
    const { bus, made } = rig();
    const { doc, win } = page();
    watchPage(bus, doc, win);
    await bus.toggle();
    win.dispatchEvent(new Event("blur"));
    expect(master(made[0]).value).toBe(1);
  });
  it("S315-AC5: off stays off when he comes back", async () => {
    const { bus, made } = rig();
    const { doc, win, see } = page();
    watchPage(bus, doc, win);
    await bus.toggle();
    await bus.toggle();
    vi.advanceTimersByTime(250);
    see("hidden");
    see("visible");
    expect(made[0].state).toBe("suspended");
  });
  it("S315-AC5: signing out leaves the page, which ends the sound", async () => {
    const { bus, made } = rig();
    const { doc, win } = page();
    watchPage(bus, doc, win);
    await bus.toggle();
    win.dispatchEvent(new Event("pagehide"));
    expect(made[0].state).toBe("closed");
    expect(bus.state()).toBe("off");
  });
  it("S315-AC5: the watchers can be taken off", async () => {
    const { bus, made } = rig();
    const { doc, win, see } = page();
    watchPage(bus, doc, win)();
    await bus.toggle();
    see("hidden");
    expect(master(made[0]).value).toBe(1);
  });
});

describe("sound that will not start", () => {
  it("S315-AC6: a browser with no audio goes back to off and says so", async () => {
    const bus = createBus(() => {
      throw new Error("no AudioContext");
    });
    await bus.toggle();
    expect(bus.state()).toBe("blocked");
    expect(() => bus.cue("knock")).not.toThrow();
    expect(() => bus.outdoors(true)).not.toThrow();
    await bus.toggle();
    expect(bus.state()).toBe("blocked");
  });
  it("S315-AC6: a browser that refuses goes back to off and lets the context go", async () => {
    const { bus, made } = rig(() => Object.assign(new FakeAudio(), { refuses: true }));
    await bus.toggle();
    expect(bus.state()).toBe("blocked");
    expect(made[0].state).toBe("closed");
  });
  it("S315-AC6: a refusal that comes after he turned it off says nothing", async () => {
    let refuse = () => {};
    const { bus } = rig(() => {
      const ctx = new FakeAudio();
      ctx.resume = () => new Promise<void>((_, no) => (refuse = () => no(new Error("late"))));
      return ctx;
    });
    const first = bus.toggle();
    await bus.toggle();
    refuse();
    await first;
    expect(bus.state()).toBe("off");
  });
  it("S315-AC6: the app's own context fails cleanly where the browser has none", async () => {
    vi.stubGlobal("window", {});
    vi.resetModules();
    const { soundBus } = await import("./bus");
    await soundBus.toggle();
    expect(soundBus.state()).toBe("blocked");
  });
});

describe("soft, small and private", () => {
  it("S315-AC7: everything reaches the speaker through the one limit at a quarter", async () => {
    const { bus, made } = rig();
    bus.outdoors(true);
    await bus.toggle();
    for (const c of CUES) bus.cue(c);
    const ctx = made[0];
    const into = ctx.nodes.filter((n) => n.to === ctx.destination);
    expect(into.map((n) => n.kind)).toEqual(["limit"]);
    expect(Math.max(...into[0].curve!)).toBe(MASTER_LIMIT);
    const ends = (n: FakeNode): FakeNode => (n.to ? ends(n.to) : n);
    for (const n of ctx.nodes) expect(ends(n)).toBe(ctx.destination);
  });
  it("S315-AC7: nothing is stored, sent or downloaded", async () => {
    const touched = vi.fn();
    const store = { getItem: touched, setItem: touched, removeItem: touched };
    for (const name of ["fetch", "XMLHttpRequest", "Audio"]) vi.stubGlobal(name, touched);
    vi.stubGlobal("localStorage", store);
    vi.stubGlobal("sessionStorage", store);
    const { bus } = rig();
    bus.outdoors(true);
    await bus.toggle();
    for (const c of CUES) bus.cue(c);
    await bus.toggle();
    expect(touched).not.toHaveBeenCalled();
    const dir = fileURLToPath(new URL("./", import.meta.url));
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts") && !n.endsWith(".test.ts"))) {
      expect(readFileSync(dir + f, "utf8")).not.toMatch(/fetch\(|Storage|indexedDB|cookie|sendBeacon|\.(mp3|ogg|wav)/);
    }
  });
});
