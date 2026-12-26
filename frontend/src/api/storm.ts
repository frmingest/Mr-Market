// The storm prices' one call (S111 plan, API contracts). Same-origin, cookie only. The server works the prices out;
// any answer that is not whole is a failure, never a price (S111-AC9). Nothing is stored.
import type { components } from "./types.gen";

export type Storm = components["schemas"]["StormV1"];
export type StormFetch = { kind: "ok"; storm: Storm } | { kind: "failed" };

const TIMEOUT_MS = 10_000;
const FALLS = 3;

export async function fetchStorm(fetchFn: typeof fetch = fetch): Promise<StormFetch> {
  try {
    const res = await fetchFn("/api/storm", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status !== 200) return { kind: "failed" };
    const body: unknown = await res.json();
    return looksLikeStorm(body) ? { kind: "ok", storm: body } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

const threeTexts = (v: unknown): boolean => Array.isArray(v) && v.length === FALLS && v.every((x) => typeof x === "string");

/** Enough of `StormV1` to print it: each tower has its price and all three storm prices, or none of them. */
export function looksLikeStorm(v: unknown): v is Storm {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Record<string, unknown>;
  if (!threeTexts(s.falls) || !Array.isArray(s.towers)) return false;
  return s.towers.every((t: Record<string, unknown> | null) => {
    if (typeof t !== "object" || t === null || typeof t.id !== "string") return false;
    if (t.after === null) return true;
    return threeTexts(t.after) && typeof t.price === "string" && typeof t.currency === "string";
  });
}
