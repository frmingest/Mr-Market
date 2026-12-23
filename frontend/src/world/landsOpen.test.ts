import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LANDS_OPEN, YARD_MEASURED, landsOpen, tableAllowsOpening, yardPhoneRuns } from "./landsOpen";

const HEAD = [
  "| Date | Place | Device | How | Average fps | Slowest 5 %, ms | Longest, ms | Draws | Triangles | Data, MB |",
  "|---|---|---|---|---|---|---|---|---|---|",
];
const row = (fps: string, device = "Faiz's phone", place = "Practice yard", how = "the speed check") =>
  `| 2027-01-05 | ${place} | ${device} | ${how} | ${fps} | 40.0 | 90.0 | 36 | 66,314 | 0.96 |`;
const table = (...rows: string[]) => ["# Performance table", "", ...HEAD, ...rows, "", "Some words."].join("\n");

describe("the door on the live app", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("S103-AC12: a live build reads the yard's mark, not a fixed answer", async () => {
    vi.stubEnv("MODE", "production");
    vi.resetModules();
    const live = await import("./landsOpen");
    expect(live.LANDS_OPEN).toBe(live.YARD_MEASURED);
  });

  it("S103-AC12: closed on the live app until the yard is measured, open in test builds", () => {
    expect(landsOpen(false, "production")).toBe(false);
    expect(landsOpen(true, "production")).toBe(true);
    for (const mode of ["e2e", "test", "development"]) expect(landsOpen(false, mode)).toBe(true);
  });

  it("S103-AC12: this build is a test build, so the door is open here", () => {
    expect(LANDS_OPEN).toBe(true);
  });

  it("S103-AC12: the yard is not marked measured unless the table has both runs", () => {
    const url = new URL("../../../docs/3d/perf-table.md", import.meta.url);
    const text = existsSync(url) ? readFileSync(url, "utf8") : null;
    expect(!YARD_MEASURED || tableAllowsOpening(text)).toBe(true);
  });

  it("S103-AC12: no table, or an empty one, does not open the door", () => {
    for (const t of [null, "", table(), "# Performance table\n\nNothing yet."]) expect(tableAllowsOpening(t)).toBe(false);
  });

  it("S103-AC12: two yard phone runs of 30 or more open it", () => {
    expect(yardPhoneRuns(table(row("30"), row("44.7")))).toEqual([30, 44.7]);
    expect(tableAllowsOpening(table(row("30"), row("30.0")))).toBe(true);
    expect(tableAllowsOpening(table(row("31"), row("31", "Faiz’s phone")))).toBe(true);
    expect(tableAllowsOpening(table(row("12"), row("33"), row("34")))).toBe(true);
  });

  it("S103-AC12: 29.9, or one run, is not enough", () => {
    expect(tableAllowsOpening(table(row("29.9"), row("45")))).toBe(false);
    expect(tableAllowsOpening(table(row("29.9"), row("29.9")))).toBe(false);
    expect(tableAllowsOpening(table(row("60")))).toBe(false);
  });

  it("S103-AC12: desktop, headless and other places' runs do not count", () => {
    const one = row("45");
    expect(tableAllowsOpening(table(one, row("60", "Faiz's desktop")))).toBe(false);
    expect(tableAllowsOpening(table(one, row("60", "phone tier, 390 x 844", "Practice yard, sample town", "headless Chromium, start view")))).toBe(false);
    expect(tableAllowsOpening(table(one, row("60", "Faiz's phone", "Practice yard", "headless Chromium")))).toBe(false);
    expect(tableAllowsOpening(table(one, row("60", "Faiz's phone", "A company's land")))).toBe(false);
    expect(tableAllowsOpening(table(one, row("60", "Sam's phone")))).toBe(false);
    expect(tableAllowsOpening(table(row("60", "desktop"), row("60", "desktop")))).toBe(false);
  });

  it("S103-AC12: blank, unknown or unreadable cells are not runs", () => {
    for (const bad of ["", " ", "?", "not measured", "not judged", "about 40", "30 fps"]) {
      expect(tableAllowsOpening(table(row("45"), row(bad))), bad).toBe(false);
    }
    expect(tableAllowsOpening(table(row("45"), "| | Practice yard | Faiz's phone |"))).toBe(false);
    expect(tableAllowsOpening(table(row("45"), row("45", "")))).toBe(false);
  });

  it("S103-AC12: rows outside a table with the right headings are not read", () => {
    expect(tableAllowsOpening([row("45"), row("45")].join("\n"))).toBe(false);
    expect(tableAllowsOpening(["| Place | Device |", "|---|---|", row("45"), row("45")].join("\n"))).toBe(false);
    expect(tableAllowsOpening(`${table(row("45"))}\n\n${row("45")}`)).toBe(false);
  });
});
