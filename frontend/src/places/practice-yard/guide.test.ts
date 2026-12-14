import { describe, expect, it } from "vitest";
import { FRESH, STEPS, ended, nextStep, observe, skip, type GuideProgress, type Near, type Step, type Town } from "./guide";

const ready: Town = { status: "ready", anyClear: true, anyFog: true };
const progress = (done: Step[], skipped = false): GuideProgress => ({ done, skipped });
const seen = (near: Near, wasNear: Near = "none", plainOpen = false) => ({ near, wasNear, plainOpen });

describe("guide: which line shows (nextStep)", () => {
  it("S201-AC17: loading, failed and empty towns show no line", () => {
    for (const status of ["loading", "failed", "empty"] as const) {
      expect(nextStep(FRESH, { ...ready, status }, "none"), status).toBeNull();
    }
  });
  it("S201-AC17: a skipped guide shows no line, even next to fog", () => {
    expect(nextStep(progress([], true), ready, "none")).toBeNull();
    expect(nextStep(progress([], true), ready, "fog")).toBeNull();
  });
  it("S201-AC17: a fresh guide asks to walk up to a tower, next to nothing and next to a clear one", () => {
    expect(nextStep(FRESH, ready, "none")).toBe("reach");
    expect(nextStep(FRESH, ready, "clear")).toBe("reach");
  });
  it("S201-AC17: after reach, the read line", () => {
    expect(nextStep(progress(["reach"]), ready, "clear")).toBe("read");
    expect(nextStep(progress(["reach"]), ready, "none")).toBe("read");
  });
  it("S201-AC17: after read, find the fog; then the fog line until it leaves fog", () => {
    expect(nextStep(progress(["reach", "read"]), ready, "none")).toBe("findFog");
    expect(nextStep(progress(["reach", "read", "findFog"]), ready, "fog")).toBe("fog");
    expect(nextStep(progress(["reach", "read", "findFog"]), ready, "none")).toBe("fog");
  });
  it("S201-AC17: next to fog, the fog line comes first at any earlier step", () => {
    expect(nextStep(FRESH, ready, "fog")).toBe("fog");
    expect(nextStep(progress(["reach"]), ready, "fog")).toBe("fog");
    expect(nextStep(progress(["reach", "read"]), ready, "fog")).toBe("fog");
  });
  it("S201-AC17: after the fog steps, open the Plain view", () => {
    expect(nextStep(progress(["reach", "read", "findFog", "fog"]), ready, "none")).toBe("plain");
    expect(nextStep(progress(["reach", "read", "findFog", "fog"]), ready, "fog")).toBe("plain");
  });
  it("S201-AC17: a town with no fog skips both fog steps", () => {
    const noFog: Town = { ...ready, anyFog: false };
    expect(nextStep(progress(["reach", "read"]), noFog, "none")).toBe("plain");
  });
  it("S201-AC17: a town with no clear tower skips the read step", () => {
    const allFog: Town = { ...ready, anyClear: false };
    expect(nextStep(progress(["reach"]), allFog, "none")).toBe("findFog");
  });
  it("S201-AC17: plain done ends the guide at any step; all done shows no line", () => {
    expect(nextStep(progress(["plain"]), ready, "fog")).toBeNull();
    expect(nextStep(progress(["reach", "plain"]), ready, "none")).toBeNull();
    expect(nextStep(progress([...STEPS]), ready, "none")).toBeNull();
  });
});

describe("guide: what the walk teaches (observe)", () => {
  it("S201-AC17: standing next to any tower finishes reach", () => {
    expect(observe(FRESH, seen("clear")).done).toEqual(["reach"]);
    expect(observe(FRESH, seen("fog")).done).toContain("reach");
  });
  it("S201-AC17: walking away from a clear tower finishes read", () => {
    const p = progress(["reach"]);
    expect(observe(p, seen("clear", "clear"))).toBe(p);
    expect(observe(p, seen("none", "clear")).done).toEqual(["reach", "read"]);
  });
  it("S201-AC17: standing in fog finishes findFog; leaving it finishes fog", () => {
    const inFog = observe(progress(["reach", "read"]), seen("fog", "none"));
    expect(inFog.done).toEqual(["reach", "read", "findFog"]);
    expect(observe(inFog, seen("fog", "fog"))).toBe(inFog);
    expect(observe(inFog, seen("none", "fog")).done).toEqual(["reach", "read", "findFog", "fog"]);
  });
  it("S201-AC17: opening the Plain view at any step ends the guide", () => {
    const p = observe(FRESH, seen("none", "none", true));
    expect(p.done).toContain("plain");
    expect(nextStep(p, ready, "none")).toBeNull();
  });
  it("S201-AC17: nothing new gives back the same object; a skipped guide never changes", () => {
    expect(observe(FRESH, seen("none"))).toBe(FRESH);
    const skipped = progress([], true);
    expect(observe(skipped, seen("fog", "none", true))).toBe(skipped);
  });
  it("S201-AC17: a step is never written twice", () => {
    const p = observe(progress(["reach"]), seen("clear", "none"));
    expect(p.done).toEqual(["reach"]);
  });
});

describe("guide: one teacher", () => {
  it("S201-AC26: every state gives one line key or none", () => {
    const subsets = Array.from({ length: 1 << STEPS.length }, (_, m) => STEPS.filter((_, i) => m & (1 << i)));
    const towns: Town[] = [];
    for (const status of ["loading", "failed", "empty", "ready"] as const)
      for (const anyClear of [true, false]) for (const anyFog of [true, false]) towns.push({ status, anyClear, anyFog });
    let states = 0;
    for (const done of subsets)
      for (const skipped of [false, true])
        for (const town of towns)
          for (const near of ["none", "clear", "fog"] as const) {
            const line = nextStep({ done, skipped }, town, near);
            expect(line === null || STEPS.includes(line)).toBe(true);
            states++;
          }
    expect(states).toBe(32 * 2 * 16 * 3);
  });
});

describe("guide: skip and the end", () => {
  const some: GuideProgress = { done: ["reach", "read"], skipped: false };
  it("S201-AC19: skip keeps the steps done and hides every line for good", () => {
    const s = skip(some);
    expect(s).toEqual({ done: ["reach", "read"], skipped: true });
    expect(nextStep(s, { status: "ready", anyClear: true, anyFog: true }, "fog")).toBeNull();
    expect(skip(s), "skipping twice changes nothing").toBe(s);
  });
  it("S201-AC17: the guide is over once skipped or once the Plain view was opened, not before", () => {
    expect(ended(FRESH)).toBe(false);
    expect(ended(some)).toBe(false);
    expect(ended(skip(some))).toBe(true);
    expect(ended({ done: ["plain"], skipped: false })).toBe(true);
  });
});
