import { describe, expect, it } from "vitest";
import { bytesFetched, CHECK_MS, ENTRY_LIMIT, logFrame, newFrameLog, noteFullPicture, ROUND, speedRoute, summarise, type RouteStep } from "./speedCheck";

const at = (tMs: number, still = false): RouteStep => ({ ...speedRoute(tMs, still, { x: 9, z: 9, yaw: 9 }) });
const logOf = (frames: number[]) => {
  const log = newFrameLog();
  for (const ms of frames) logFrame(log, ms);
  return log;
};

describe("the speed check's route", () => {
  it("S312-AC10: three rounds of one path fill 30 s, and each round ends where it began", () => {
    expect(ROUND.reduce((s, l) => s + l.s, 0) * 3 * 1000).toBe(CHECK_MS);
    expect(ROUND.reduce((s, l) => s + l.s * l.x, 0)).toBe(0);
    expect(ROUND.reduce((s, l) => s + l.s * l.z, 0)).toBe(0);
    for (let t = 0; t < CHECK_MS; t += 50) expect(Math.hypot(at(t).x, at(t).z), `at ${t} ms`).toBe(1);
    expect(at(0)).toMatchObject({ x: 0, z: -1 });
    expect(at(2000)).toMatchObject({ x: -1, z: 0 });
    expect(at(10_000)).toMatchObject({ x: 0, z: -1 });
  });

  it("S312-AC10: the view turns one full circle, evenly, and the walk ends with the check", () => {
    expect(at(0).yaw).toBe(0);
    expect(at(15_000).yaw).toBeCloseTo(Math.PI, 10);
    expect(at(CHECK_MS)).toEqual({ x: 0, z: 0, yaw: 2 * Math.PI });
    expect(at(CHECK_MS + 5000)).toEqual(at(CHECK_MS));
  });

  it("S312-AC8: the view does not turn under reduced motion, and the path is the same", () => {
    for (let t = 0; t <= CHECK_MS; t += 250) {
      expect(at(t, true).yaw).toBe(0);
      expect([at(t, true).x, at(t, true).z]).toEqual([at(t).x, at(t).z]);
    }
  });
});

describe("the speed check's numbers", () => {
  it("S312-AC10: the average is frames over time, not an average of rates", () => {
    // 95 frames of 10 ms and 5 of 50 ms: 100 frames in 1,200 ms.
    const s = summarise(logOf([...Array<number>(95).fill(10), ...Array<number>(5).fill(50)]))!;
    expect(s.averageFps).toBeCloseTo(100 / 1.2, 5);
    expect(s.slow5Ms).toBe(10);
    expect(s.longestMs).toBe(50);
  });

  it("S312-AC10: the slowest-5 % time and the longest frame, whatever the order", () => {
    expect(summarise(logOf([50, 10, 50, ...Array<number>(17).fill(20)]))).toMatchObject({ slow5Ms: 50, longestMs: 50 });
    expect(summarise(logOf([16]))).toEqual({ averageFps: 62.5, slow5Ms: 16, longestMs: 16 });
  });

  it("S312-AC10: no frame is unknown, and nonsense or a full log adds nothing", () => {
    expect(summarise(logOf([]))).toBeNull();
    expect(summarise(logOf([0, -3, Number.NaN, Number.POSITIVE_INFINITY]))).toBeNull();
    const log = newFrameLog();
    for (let i = 0; i < log.ms.length + 10; i++) logFrame(log, 4);
    expect(log.count).toBe(log.ms.length);
  });

  it("S312-AC10: data fetched is a sum, a cached file is a real 0, and anything missing is unknown", () => {
    expect(bytesFetched([{ transferSize: 300 }, { transferSize: 0 }, { transferSize: 1200 }])).toBe(1500);
    expect(bytesFetched([{ transferSize: 300 }, {}])).toBeNull();
    expect(bytesFetched([{ transferSize: Number.NaN }])).toBeNull();
    expect(bytesFetched([])).toBeNull();
    expect(bytesFetched(Array.from({ length: ENTRY_LIMIT }, () => ({ transferSize: 1 })))).toBeNull();
  });

  it("S312-AC10: the first full picture keeps its first time, and a failed model leaves it unknown for the visit", () => {
    expect(noteFullPicture(null, "loading", 900)).toBeNull();
    expect(noteFullPicture(null, "drawn", 1200)).toBe(1200);
    expect(noteFullPicture(1200, "drawn", 9000)).toBe(1200);
    expect(noteFullPicture(null, "failed", 1200)).toBe("failed");
    expect(noteFullPicture("failed", "drawn", 9000)).toBe("failed");
  });
});
