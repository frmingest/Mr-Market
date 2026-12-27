// S112-AC2, AC6, AC9: the lines for one tower, from the server's answer. Spaces in a day do not break.
import { describe, expect, it } from "vitest";
import { REASONS, type MarksLoad, type TowerMark } from "../api/marks";
import { marksWords } from "../data/words/marks";
import { markText, plainMarks } from "./markLines";

const plain = (s: string | null | undefined) => s?.replace(/\u00a0/g, " ") ?? null;
const known: TowerMark["returns"] = { tier: "mixed", good_years: 4, years: 5, hurdle: "0.10", reason: null, year_end: "2025-12-31" };
const none = (reason: (typeof REASONS)[number], year_end: string | null = "2025-12-31"): TowerMark["returns"] => ({
  tier: reason === "fund" || reason === "bank" ? "not_applicable" : "unknown",
  good_years: null,
  years: null,
  hurdle: null,
  reason,
  year_end,
});
const load = (returns: TowerMark["returns"], report: TowerMark["report"] = null): MarksLoad => ({ kind: "ready", marks: { rules_version: "returns_record_v1", as_of: "2026-12-01", towers: [{ id: "a", report, returns }] } });
const words = (s: string) => s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

describe("a tower's lines", () => {
  it("S112-AC2: the raven's one line, only while the report is new", () => {
    expect(plain(markText(load(known, { published_on: "2026-03-20", new: true }), "a").raven)).toBe("New yearly report, published 20 Mar 2026");
    expect(markText(load(known, { published_on: "2026-03-20", new: false }), "a").raven).toBeNull();
    expect(markText(load(known, null), "a").raven).toBeNull();
    expect(markText(load(known, { published_on: "not a day", new: true }), "a").raven).toBeNull();
  });
  it("S112-AC14: a known record says its number, and opens the year's end, the rule and the two cautions", () => {
    const t = markText(load(known), "a");
    expect(t.head).toBe("Returns record (proxy): 4 of 5 years at 10% or better");
    expect(t.reason).toBeNull();
    expect(t.details?.map(plain)).toEqual(["The last report year ended 31 Dec 2025.", "Rule version: returns_record_v1", "Rented assets may be left out.", "It can't say why, or if it will last.", "Wide water: 5 good years. Narrow: 3 or 4.", "Dry ditch: fewer. Posts: not known."]);
  });
  it("S112-AC14: the number is printed as sent: nought good years is 0 of 5, and 0.125 is 12.5%", () => {
    expect(markText(load({ ...known, tier: "thin", good_years: 0, hurdle: "0.125" }), "a").head).toBe("Returns record (proxy): 0 of 5 years at 12.5% or better");
  });
  it("S112-AC14: an unknown one says so, with its reason, and never a number", () => {
    for (const reason of REASONS.filter((r) => r !== "fund" && r !== "bank")) {
      const t = markText(load(none(reason)), "a");
      expect(t.head, reason).toBe("Returns record: not known");
      expect(t.reason, reason).toBe(marksWords.reasons[reason]);
      expect(`${t.head} ${t.reason}`, reason).not.toMatch(/\d/);
    }
    expect(new Set(Object.values(marksWords.reasons)).size).toBe(10);
  });
  it("S112-AC14: with no report there is nothing to open; with one, its year's end is there", () => {
    expect(markText(load(none("no_report", null)), "a").details).toBeNull();
    expect(plain(markText(load(none("too_old", "2023-12-31")), "a").details?.[0])).toBe("The last report year ended 31 Dec 2023.");
  });
  it("S112-AC14: a bank or a fund has no record at all, and nothing to count", () => {
    expect(markText(load(none("bank")), "a")).toEqual({ raven: null, head: "No returns record for a bank", reason: null, details: null });
    expect(markText(load(none("fund", null)), "a").head).toBe("No returns record for a fund");
  });
  it("S112-AC14: every line is twelve words or fewer", () => {
    const all = [...Object.values(marksWords.reasons), ...[known, none("bank"), none("too_old")].flatMap((r) => { const t = markText(load(r, { published_on: "2026-03-20", new: true }), "a"); return [t.raven, t.head, t.reason, ...(t.details ?? [])]; })];
    for (const line of all) if (line) expect(words(line.replace(/\u00a0/g, "-")), line).toBeLessThanOrEqual(12);
  });
  it("S112-AC15: opened, a known record and an unknown one with a report say what the shapes mean", () => {
    for (const r of [known, none("too_old", "2023-12-31")]) expect(markText(load(r), "a").details?.slice(-2)).toEqual(["Wide water: 5 good years. Narrow: 3 or 4.", "Dry ditch: fewer. Posts: not known."]);
    expect(words("Wide water: 5 good years. Narrow: 3 or 4.")).toBeLessThanOrEqual(12);
    expect(words("Dry ditch: fewer. Posts: not known.")).toBeLessThanOrEqual(12);
  });
  it("S112-AC14: the three reasons the review reworded", () => {
    expect(marksWords.reasons.no_money).toBe("Cash covers all the money in the business.");
    expect(marksWords.reasons.figure_missing).toBe("A needed number is missing.");
    expect(marksWords.reasons.too_few_years).toBe("Under five years of reports.");
  });
  it("S112-AC9: while the marks are on their way, and once they fail, one line each and no number", () => {
    expect(markText({ kind: "pending" }, "a")).toEqual({ raven: null, head: "Reading the reports", reason: null, details: null });
    expect(markText({ kind: "failed" }, "a")).toEqual({ raven: null, head: "The reports did not answer", reason: null, details: null });
  });
  it("S112-AC9: a tower the answer does not name is not known", () => {
    expect(markText(load(known), "other")).toEqual({ raven: null, head: "Returns record: not known", reason: null, details: null });
  });
  it("S112-AC9: the Plain view says it once above the list, not on every tower", () => {
    expect(plainMarks({ kind: "pending" }).line).toBe("Reading the reports");
    expect(plainMarks({ kind: "failed" }).line).toBe("The reports did not answer");
    expect(plainMarks({ kind: "failed" }).of("a")).toBeNull();
    const ready = plainMarks(load(known));
    expect(ready.line).toBeNull();
    expect(ready.of("a")?.head).toContain("4 of 5");
  });
});
