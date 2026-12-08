// The budget file reader and the verdict. Pure: no three, no DOM. Standard 3d-world rules 1 and 47.

export type Tier = "desktop" | "phone";
export type Metric = "draws" | "triangles" | "bytes";
export type TierLimits = Record<Tier, number>;
export type PlaceBudget = Record<Metric, TierLimits> & { blockAbove: number };
export interface BudgetFile {
  version: 1;
  refReport: string;
  places: Record<string, PlaceBudget>;
}
export type Verdict = "ok" | "report" | "block" | "unknown";

const METRICS: Metric[] = ["draws", "triangles", "bytes"];
const TIERS: Tier[] = ["desktop", "phone"];

/** Under or at the limit is ok; over it up to blockAbove times it is report-only; above that blocks.
 *  An unknown count is "unknown", never ok. A bad limit or blockAbove is a programming error and throws. */
export function budgetVerdict(count: number | null | undefined, limit: number, blockAbove: number): Verdict {
  if (!Number.isFinite(limit) || limit < 0) throw new Error(`budget limit must be a number of 0 or more, got ${limit}`);
  if (!Number.isFinite(blockAbove) || blockAbove < 1) throw new Error(`blockAbove must be 1 or more, got ${blockAbove}`);
  if (count === null || count === undefined || !Number.isFinite(count)) return "unknown";
  if (count <= limit) return "ok";
  return count <= limit * blockAbove ? "report" : "block";
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Reads parsed JSON into a typed budget file. Any malformed entry throws and names the place and field. */
export function readBudgets(raw: unknown): BudgetFile {
  if (!isObj(raw)) throw new Error("budgets: not an object");
  if (raw.version !== 1) throw new Error(`budgets: version must be 1, got ${String(raw.version)}`);
  if (!isObj(raw.places)) throw new Error("budgets: places must be an object");
  const places: Record<string, PlaceBudget> = {};
  for (const [id, e] of Object.entries(raw.places)) {
    if (!isObj(e)) throw new Error(`budgets: ${id} is not an object`);
    const ba = e.blockAbove;
    if (typeof ba !== "number" || !Number.isFinite(ba) || ba < 1) throw new Error(`budgets: ${id} blockAbove must be 1 or more`);
    const out = { blockAbove: ba } as PlaceBudget;
    for (const m of METRICS) {
      const t = e[m];
      if (!isObj(t)) throw new Error(`budgets: ${id} ${m} missing`);
      const limits = {} as TierLimits;
      for (const tier of TIERS) {
        const v = t[tier];
        if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new Error(`budgets: ${id} ${m} ${tier} must be a number of 0 or more`);
        limits[tier] = v;
      }
      out[m] = limits;
    }
    places[id] = out;
  }
  return { version: 1, refReport: typeof raw.refReport === "string" ? raw.refReport : "", places };
}
