import { describe, it, expect } from "vitest";
import { newFrameStats, recordFrame, readFrameStats, formatStat } from "./frameStats";

describe("frameStats", () => {
  it("S301-AC12: unknown before the first frame, never 0", () => {
    const s = newFrameStats();
    expect(readFrameStats(s)).toEqual({ known: false });
    expect(formatStat(readFrameStats(s), "draws")).toBe("?");
    expect(formatStat(readFrameStats(s), "fps")).toBe("?");
  });
  it("S301-AC12: lines are draws, triangles and fps from the last frame", () => {
    const s = newFrameStats();
    recordFrame(s, { draws: 19, triangles: 4200, frameMs: 16.5 });
    const r = readFrameStats(s);
    expect(r).toEqual({ known: true, draws: 19, triangles: 4200, fps: 61 });
    expect(formatStat(r, "draws")).toBe("19");
    expect(formatStat(r, "triangles")).toBe("4200");
    expect(formatStat(r, "fps")).toBe("61");
  });
  it("S301-AC12: a bad frame (NaN, negative, zero time) stays unknown", () => {
    const s = newFrameStats();
    recordFrame(s, { draws: NaN, triangles: 1, frameMs: 16 });
    recordFrame(s, { draws: 1, triangles: -3, frameMs: 16 });
    recordFrame(s, { draws: 1, triangles: 1, frameMs: 0 });
    expect(readFrameStats(s)).toEqual({ known: false });
  });
  it("S301-AC12: a bad frame after a good one keeps the last good numbers", () => {
    const s = newFrameStats();
    recordFrame(s, { draws: 5, triangles: 50, frameMs: 20 });
    recordFrame(s, { draws: NaN, triangles: 1, frameMs: 20 });
    expect(readFrameStats(s)).toEqual({ known: true, draws: 5, triangles: 50, fps: 50 });
  });
  it("S301-AC12: reset (Plain view, no canvas) returns to unknown", () => {
    const s = newFrameStats();
    recordFrame(s, { draws: 5, triangles: 50, frameMs: 20 });
    s.reset();
    expect(readFrameStats(s)).toEqual({ known: false });
  });
  it("S301-AC12: a read is a copy; changing it changes nothing", () => {
    const s = newFrameStats();
    recordFrame(s, { draws: 5, triangles: 50, frameMs: 20 });
    const r = readFrameStats(s) as { draws: number };
    r.draws = 999;
    expect(readFrameStats(s)).toMatchObject({ draws: 5 });
  });
});
