import { describe, expect, it } from "vitest";
import { initialQuality, judged, pauseQuality, qualityEnabled, qualityStep, type QualityState } from "./quality";

// Feeds 60 frames a second at frameMs from startMs for seconds; returns the final state.
function run(state: QualityState, frameMs: number, startMs: number, seconds: number): QualityState {
  let s = state;
  const dt = 1000 / 60;
  for (let t = 0; t <= seconds * 1000; t += dt) s = qualityStep(s, frameMs, startMs + t);
  return s;
}

describe("quality step", () => {
  it("S312-AC4: steps down one after 3 s averaging over 33 ms", () => {
    const s0 = initialQuality("desktop", "development");
    expect(run(s0, 40, 0, 2.9).step).toBe(0);
    expect(run(s0, 40, 0, 3.1).step).toBe(1);
  });

  it("S312-AC4: exactly 33 ms on average does not step down", () => {
    expect(run(initialQuality("desktop", "development"), 33, 0, 6).step).toBe(0);
  });

  it("S312-AC4: steps down again after another 3 s, and stops at the last step", () => {
    const s0 = initialQuality("desktop", "development");
    const t = 3.1;
    const s1 = run(s0, 40, 0, t);
    expect(s1.step).toBe(1);
    const s2 = run(s1, 40, t * 1000 + 20, 3.1);
    expect(s2.step).toBe(2);
    // Still slow, but softness helped (under 90 % of 40 ms): it stays at the last step.
    expect(run(s2, 35, 7000, 12).step).toBe(2);
  });

  it("S312-AC4: the phone stops after two steps and its tier name never changes", () => {
    const s = run(run(initialQuality("phone", "development"), 50, 0, 3.1), 40, 3120, 17);
    expect(s.step).toBe(1);
    expect(s.tier).toBe("phone");
    const d = run(run(initialQuality("desktop", "development"), 50, 0, 6.3), 40, 6320, 14);
    expect(d.step).toBe(2);
    expect(d.tier).toBe("desktop");
  });

  it("S312-AC4: steps up one only after 10 s averaging under 25 ms", () => {
    const lowered: QualityState = { ...initialQuality("desktop", "development"), step: 2 };
    expect(run(lowered, 16, 0, 9.9).step).toBe(2);
    expect(run(lowered, 16, 0, 10.1).step).toBe(1);
  });

  it("S312-AC4: 25 ms on average does not step up", () => {
    const lowered: QualityState = { ...initialQuality("desktop", "development"), step: 1 };
    expect(run(lowered, 25, 0, 30).step).toBe(1);
  });

  it("S312-AC4: between 25 and 33 ms it holds where it is", () => {
    const lowered: QualityState = { ...initialQuality("desktop", "development"), step: 1 };
    expect(run(lowered, 29, 0, 60).step).toBe(1);
  });

  it("S312-AC4: it steps up one at a time and never above full", () => {
    const lowered: QualityState = { ...initialQuality("desktop", "development"), step: 2 };
    const a = run(lowered, 16, 0, 10.1);
    expect(a.step).toBe(1);
    expect(run(a, 16, 10200, 10.1).step).toBe(0);
    expect(run(initialQuality("desktop", "development"), 16, 0, 60).step).toBe(0);
  });

  it("S312-AC4: one slow spike in good frames does not step down (it is an average)", () => {
    let s = initialQuality("desktop", "development");
    const dt = 1000 / 60;
    for (let t = 0; t <= 3500; t += dt) s = qualityStep(s, t > 1000 && t < 1100 ? 120 : 16, t);
    expect(s.step).toBe(0);
  });

  it("S312-AC4: empty, unknown and stale input changes nothing", () => {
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

  it("S312-AC3: off in e2e: the step never moves and the settings stay full", () => {
    expect(qualityEnabled("e2e")).toBe(false);
    expect(qualityEnabled("production")).toBe(true);
    expect(qualityEnabled("development")).toBe(true);
    const off = initialQuality("desktop", "e2e");
    expect(run(off, 200, 0, 30).step).toBe(0);
    const offUp: QualityState = { ...off, step: 1 };
    expect(run(offUp, 5, 0, 30).step).toBe(1);
  });

  it("S312-AC4: it is pure, the input state is not changed", () => {
    const s0 = Object.freeze(initialQuality("desktop", "development"));
    expect(() => qualityStep(s0, 40, 10)).not.toThrow();
  });

  // A device whose frame time depends on the step: runs seconds of it and lists the steps it moved to.
  function device(state: QualityState, ms: (step: number, tMs: number) => number, seconds: number, startMs = 0): { state: QualityState; moves: number[] } {
    let s = state;
    const moves: number[] = [];
    for (let t = startMs; t < startMs + seconds * 1000; ) {
      const frame = ms(s.step, t);
      t += frame;
      const next = qualityStep(s, frame, t);
      if (next.step !== s.step) moves.push(next.step);
      s = next;
    }
    return { state: s, moves };
  }
  const phone = () => initialQuality("phone", "production");

  it("S312-AC4: a phone slow only when sharp changes three times in ten minutes, and ends soft", () => {
    expect(device(phone(), (step) => (step === 0 ? 40 : 20), 600).moves).toEqual([1, 0, 1]);
  });

  it("S312-AC4: a power saver's steady 30 frames a second goes back to sharp and stays", () => {
    const { state, moves } = device(phone(), () => 1000 / 30, 600);
    expect(moves).toEqual([1, 0]);
    expect(state.held).toBe(true);
    expect(device(state, () => 80, 60, 600_000).moves).toEqual([]);
  });

  it("S312-AC4: a busy processor, just as slow when soft, ends sharp", () => {
    expect(device(phone(), () => 45, 600).moves).toEqual([1, 0]);
    // Desktop tries both lower steps before it gives up on softness.
    expect(device(initialQuality("desktop", "production"), () => 45, 600).moves).toEqual([1, 2, 0]);
  });

  it("S312-AC4: over 90 % of the sharp average is no help; 90 % is", () => {
    expect(device(phone(), (step) => (step === 0 ? 50 : 45.5), 60).moves).toEqual([1, 0]);
    expect(device(phone(), (step) => (step === 0 ? 50 : 45), 60).moves).toEqual([1]);
  });

  it("S312-AC4: a phone that gets hot later stays soft, because softness had helped", () => {
    expect(device(phone(), (step, t) => (t > 60_000 ? 60 : step === 0 ? 40 : 28), 300).moves).toEqual([1]);
  });

  it("S312-AC4: one slow start does not cost the sharp level: it is tried again", () => {
    expect(device(phone(), (_, t) => (t < 3200 ? 60 : 16), 60).moves).toEqual([1, 0]);
  });

  it("S312-AC4: paused frames, and the frame after a pause, are not judged", () => {
    let s = pauseQuality(run(phone(), 40, 0, 2.9));
    expect(pauseQuality(s)).toBe(s);
    s = qualityStep(s, 5000, 2920);
    expect(s.down).toBeNull();
    expect(run(s, 40, 2940, 2.9).step).toBe(0);
    expect(run(s, 40, 2940, 3.1).step).toBe(1);
  });

  it("S312-AC4: a pause keeps what was learned", () => {
    const { state } = device(phone(), (step) => (step === 0 ? 40 : 20), 60);
    const paused = pauseQuality(state);
    expect(paused.slowTimes).toEqual([2, 0]);
    expect(device(paused, () => 20, 60, 60_000).moves).toEqual([]);
  });

  it("S312-AC4: a frame is judged only once this canvas has drawn and its models are drawn or have failed", () => {
    expect(judged({ drawnOnce: true, modelsLoading: false, resting: false, pictureLost: false })).toBe(true);
    expect(judged({ drawnOnce: false, modelsLoading: false, resting: false, pictureLost: false })).toBe(false);
    expect(judged({ drawnOnce: true, modelsLoading: true, resting: false, pictureLost: false })).toBe(false);
  });

  it("S312-AC5: a resting frame, or one with the picture lost, is never judged", () => {
    expect(judged({ drawnOnce: true, modelsLoading: false, resting: true, pictureLost: false })).toBe(false);
    expect(judged({ drawnOnce: true, modelsLoading: false, resting: false, pictureLost: true })).toBe(false);
  });
});
