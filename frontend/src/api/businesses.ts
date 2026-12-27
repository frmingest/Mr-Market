// The business calls (S323 plan, API contracts). Same-origin, cookie only. A bad answer is a failure, never an
// unknown business: the screen says it could not read, not that nothing is known (rule 2).
import type { components } from "./types.gen";

export type Business = components["schemas"]["BusinessV1"];
export type BusinessName = NonNullable<Business["business"]>;

export type BusinessesFetch = { kind: "ok"; companies: readonly Business[] } | { kind: "failed" };
export type BusinessSent = { kind: "stored"; row: Business } | { kind: "failed" };

type Fetch = typeof fetch;
const URL = "/api/businesses";
const READ_TIMEOUT_MS = 10_000;
const SEND_TIMEOUT_MS = 15_000; // a stalled phone line ends as "Not saved", never as a silent panel

export async function fetchBusinesses(fetchFn: Fetch = fetch): Promise<BusinessesFetch> {
  try {
    const res = await fetchFn(URL, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (res.status !== 200) return { kind: "failed" };
    const companies = ((await res.json()) as { companies?: unknown } | null)?.companies;
    return Array.isArray(companies) && companies.every(looksLikeBusiness) ? { kind: "ok", companies } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

/** A pick, or with null "Use the looked-up one". */
export async function sendBusiness(company: string, business: BusinessName | null, fetchFn: Fetch = fetch): Promise<BusinessSent> {
  try {
    const res = await fetchFn(`${URL}/${encodeURIComponent(company)}`, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ business }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (res.status === 200) {
      const row: unknown = await res.json();
      if (looksLikeBusiness(row)) return { kind: "stored", row };
    }
  } catch {
    // no answer, or not JSON: not saved as far as we know
  }
  return { kind: "failed" };
}

/** Enough of `BusinessV1` to show it. */
export function looksLikeBusiness(v: unknown): v is Business {
  if (typeof v !== "object" || v === null) return false;
  const b = v as Record<string, unknown>;
  const nameOrNull = (x: unknown) => x === null || typeof x === "string";
  return typeof b.id === "string" && typeof b.old === "boolean" && [b.business, b.looked_up, b.on, b.origin].every(nameOrNull);
}
