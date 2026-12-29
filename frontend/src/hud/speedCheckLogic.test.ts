import { describe, expect, it } from "vitest";
import type { SpeedResult } from "../engine/perf/speedCheck";
import { copyLine, speedLine, speedRows } from "./speedCheckLogic";

const full: SpeedResult = {
  averageFps: 58.94,
  slow5Ms: 18.06,
  longestMs: 41,
  levelChanges: 0,
  sharpness: 1.5,
  draws: 38,
  triangles: 66314,
  fullPictureS: 2.34,
  bytes: 958_092,
  screen: { width: 390, height: 844 },
  viewStill: false,
};
const values = (r: SpeedResult) => Object.fromEntries(speedRows(r).map((row) => [row.key, row.value]));

describe("the speed check's list", () => {
  it("S312-AC10: every number, in the spec's order", () => {
    expect(speedRows(full).map((r) => r.key)).toEqual(["average", "slow5", "longest", "changes", "sharpness", "draws", "triangles", "fullPicture", "fetched", "screen"]);
    expect(Object.values(values(full))).toEqual(["58.9", "18.1", "41.0", "0", "1.50", "38", "66314", "2.3", "0.96", "390 x 844"]);
  });

  it("S312-AC10: a number the browser does not give shows ?, never 0", () => {
    const none = { ...full, averageFps: null, slow5Ms: null, longestMs: null, sharpness: null, draws: null, triangles: null, fullPictureS: null, bytes: null };
    const v = values(none);
    for (const key of ["average", "slow5", "longest", "sharpness", "draws", "triangles", "fullPicture", "fetched"]) expect(v[key], key).toBe("?");
    expect(values({ ...full, averageFps: Number.NaN }).average).toBe("?");
    expect(values({ ...full, bytes: 0 }).fetched, "all from the cache is a real 0").toBe("0.00");
  });

  it("S312-AC10: the copy text is the same list on one line", () => {
    const line = speedLine(full);
    expect(line).not.toContain("\n");
    for (const row of speedRows(full)) expect(line).toContain(`${row.label}: ${row.value}`);
    expect(line).not.toContain("view still");
  });

  it("S312-AC8: a check with the view still says so", () => {
    expect(speedLine({ ...full, viewStill: true })).toMatch(/; view still$/);
  });

  it("S312-AC10: copying answers by hand when the clipboard is missing, refuses or throws", async () => {
    const got: string[] = [];
    expect(await copyLine({ writeText: (t) => Promise.resolve(void got.push(t)) }, "a line")).toBe("copied");
    expect(got).toEqual(["a line"]);
    expect(await copyLine(undefined, "a line")).toBe("by hand");
    expect(await copyLine({ writeText: () => Promise.reject(new Error("no")) }, "a line")).toBe("by hand");
    const throws = () => {
      throw new Error("no");
    };
    expect(await copyLine({ writeText: throws }, "a line")).toBe("by hand");
  });
});
