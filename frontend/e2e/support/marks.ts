import { readFileSync } from "node:fs";

/**
 * S112: the towers' marks a browser test serves. The sample town's own, read from the file the server answers from
 * in sample mode, for a run with no server; or one made-up record for every tower of a made-up town.
 */

interface Row {
  id: string;
  published_on: string | null;
  tier: string;
  good_years: number | null;
  reason: string | null;
  year_end: string | null;
}

const record = (tier: string, good: number | null, reason: string | null, yearEnd: string | null) => ({
  tier,
  good_years: good,
  years: good === null ? null : 5,
  hurdle: good === null ? null : "0.10",
  reason,
  year_end: yearEnd,
});

/** A report published 0 to 30 days before the day judged on is new, as the server says it. */
const report = (published: string | null, asOf: string) => (published === null ? null : { published_on: published, new: Date.parse(asOf) - Date.parse(published) <= 30 * 86_400_000 && published <= asOf });

export function sampleMarks() {
  const file = new URL("../../../backend/app/world/fixtures/sample_marks_v1.json", import.meta.url);
  const sample = JSON.parse(readFileSync(file, "utf8")) as { as_of: string; towers: Row[] };
  return {
    rules_version: "returns_record_v1",
    as_of: sample.as_of,
    towers: sample.towers.map((t) => ({ id: t.id, report: report(t.published_on, sample.as_of), returns: record(t.tier, t.good_years, t.reason, t.year_end) })),
  };
}

/** Towers t0 to t(n-1), each with a new report and the same record: by default a thin one, the costliest ring. */
export function marksFor(n: number, returns = record("thin", 1, null, "2025-12-31")) {
  return {
    rules_version: "returns_record_v1",
    as_of: "2026-12-02",
    towers: Array.from({ length: n }, (_, i) => ({ id: `t${i}`, report: { published_on: "2026-11-20", new: true }, returns })),
  };
}

export const NO_RECORD_FOR_A_BANK = record("not_applicable", null, "bank", "2025-12-31");
