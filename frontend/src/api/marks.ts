// The towers' marks' one call (S112 plan, API contracts). Same-origin, cookie only. The server judges both rules; any
// answer that is not whole is a failure, never a ring or a raven (S112-AC9). Nothing is stored.
import type { components } from "./types.gen";

export type Marks = components["schemas"]["MarksV1"];
export type TowerMark = components["schemas"]["TowerMarkV1"];
export type Reason = NonNullable<TowerMark["returns"]["reason"]>;
export type MarksLoad = { readonly kind: "pending" } | { readonly kind: "failed" } | { readonly kind: "ready"; readonly marks: Marks };

const TIMEOUT_MS = 10_000;
/** The answer's closed list of reasons; a fund and a bank are never "not known". */
const NEVER = ["fund", "bank"];
export const REASONS: readonly Reason[] = ["fund", "no_report", "too_old", "newest_unclear", "class_unknown", "bank", "too_few_years", "year_missing_or_twice", "two_currencies", "figure_missing", "no_money", "tax_unclear"];
const KNOWN = ["strong", "mixed", "thin"];

export async function fetchMarks(fetchFn: typeof fetch = fetch): Promise<MarksLoad> {
  try {
    const res = await fetchFn("/api/marks", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status !== 200) return { kind: "failed" };
    const body: unknown = await res.json();
    return looksLikeMarks(body) ? { kind: "ready", marks: body } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const textOrNull = (v: unknown): boolean => v === null || typeof v === "string";

function record(r: unknown): boolean {
  if (!isRecord(r) || !textOrNull(r.year_end)) return false;
  const { tier, good_years: good, years, hurdle, reason } = r;
  if (KNOWN.includes(tier as string)) {
    return Number.isInteger(good) && Number.isInteger(years) && (good as number) >= 0 && (good as number) <= (years as number) && typeof hurdle === "string" && /^\d+(\.\d+)?$/.test(hurdle) && reason === null;
  }
  if (tier !== "unknown" && tier !== "not_applicable") return false;
  return good === null && years === null && hurdle === null && REASONS.includes(reason as Reason) && NEVER.includes(reason as string) === (tier === "not_applicable");
}

/** Enough of `MarksV1` to draw and print it: each tower has its record, and its newest report or none. */
export function looksLikeMarks(v: unknown): v is Marks {
  if (!isRecord(v) || typeof v.rules_version !== "string" || !Array.isArray(v.towers)) return false;
  return v.towers.every((t: unknown) => {
    if (!isRecord(t) || typeof t.id !== "string" || !record(t.returns)) return false;
    const report = t.report;
    return report === null || (isRecord(report) && typeof report.published_on === "string" && typeof report.new === "boolean");
  });
}
