import { describe, expect, it } from "vitest";
import { initialQuality, qualityEnabled, qualityStep, type QualityState } from "./quality";

// Feeds 60 frames a second at frameMs from startMs for seconds; returns the final state.
function run(state: QualityState, frameMs: number, startMs: number, seconds: number): QualityState {
  let s = state;
  const dt = 1000 / 60;
  for (let t = 0; t <= seconds * 1000; t += dt) s = qualityStep(s, frameMs, startMs + t);
  return s;
}

describe("quality step", () => {
  it("S301-AC3: steps down one after 3 s averaging over 33 ms", () => {
    const s0 = initialQuality("desktop", "development");
    expect(run(s0, 40, 0, 2.9).step).toBe(0);
    expect(run(s0, 40, 0, 3.1).step).toBe(1);
  });

  it("S301-AC3: exactly 33 ms on average does not step down", () => {
    expect(run(initialQuality("desktop", "development"), 33, 0, 6).step).toBe(0);
  });

  it("S301-AC3: steps down again after another 3 s, and stops at the last step", () => {
    const s0 = initialQuality("desktop", "development");
    const t = 3.1;
    const s1 = run(s0, 40, 0, t);
    expect(s1.step).toBe(1);
    const s2 = run(s1, 40, t * 1000 + 20, 3.1);
    expect(s2.step).toBe(2);
    expect(run(s2, 40, 7000, 12).step).toBe(2);
  });

  it("S301-AC3: the phone stops after two steps and its tier name never changes", () => {
    const s = run(initialQuality("phone", "development"), 50, 0, 20);
    expect(s.step).toBe(1);
    expect(s.tier).toBe("phone");
    const d = run(initialQuality("desktop", "development"), 50, 0, 20);
    expect(d.step).toBe(2);
    expect(d.tier).toBe("desktop");
  });

  it("S301-AC3: steps up one only after 10 s averaging under 25 ms", () => {
    const lowered: QualityState = { ...initialQuality("desktop", "development"), step: 2 };
    expect(run(lowered, 16, 0, 9.9).step).toBe(2);
    expect(run(lowered, 16, 0, 10.1).step).toBe(1);
  });

  it("S301-AC3: 25 ms on average does not step up", () => {
    const lowered: QualityState = { ...initialQuality("desktop", "development"), step: 1 };
    expect(run(lowered, 25, 0, 30).step).toBe(1);
  });

  it("S301-AC3: between 25 and 33 ms it holds where it is", () => {
    const lowered: QualityState = { ...initialQuality("desktop", "development"), step: 1 };
    expect(run(lowered, 29, 0, 60).step).toBe(1);
  });

  it("S301-AC3: it steps up one at a time and never above full", () => {
    const lowered: QualityState = { ...initialQuality("desktop", "development"), step: 2 };
    const a = run(lowered, 16, 0, 10.1);
    expect(a.step).toBe(1);
    expect(run(a, 16, 10200, 10.1).step).toBe(0);
    expect(run(initialQuality("desktop", "development"), 16, 0, 60).step).toBe(0);
  });

  it("S301-AC3: one slow spike in good frames does not step down (it is an average)", () => {
    let s = initialQuality("desktop", "development");
    const dt = 1000 / 60;
    for (let t = 0; t <= 3500; t += dt) s = qualityStep(s, t > 1000 && t < 1100 ? 120 : 16, t);
    expect(s.step).toBe(0);
  });

  it("S301-AC3: empty, unknown and stale input changes nothing", () => {
    const s0 = initialQuality("desktop", "development");
    expect(qualityStep(s0, Number.NaN, 100)).toEqual(s0);
    expect(qualityStep(s0, -5, 100)).toEqual(s0);
    expect(qualityStep(s0, 0, 100)).toEqual(s0);
    expect(qualityStep(s0, 40, Number.NaN)).toEqual(s0);
    // A hidden tab: one long gap restarts the window; bad frames before it do not count.
    let s = run(s0, 40, 0, 2);
    s = qualityStep(s, 40, 60_000);
    expect(s.step).toBe(0);
    expect(run(s, 40, 60_020, 2.9).step).toBe(0);
  });

  it("S301-AC3: off in e2e: the step never moves and the settings stay full", () => {
    expect(qualityEnabled("e2e")).toBe(false);
    expect(qualityEnabled("production")).toBe(true);
    expect(qualityEnabled("development")).toBe(true);
    const off = initialQuality("desktop", "e2e");
    expect(run(off, 200, 0, 30).step).toBe(0);
    const offUp: QualityState = { ...off, step: 1 };
    expect(run(offUp, 5, 0, 30).step).toBe(1);
  });

  it("S301-AC3: it is pure, the input state is not changed", () => {
    const s0 = Object.freeze(initialQuality("desktop", "development"));
    expect(() => qualityStep(s0, 40, 10)).not.toThrow();
  });
});
