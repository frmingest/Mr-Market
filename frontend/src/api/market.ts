// The marketplace's read (S109 plan, API contracts). Same-origin, cookie only. A bad answer is a failure, never "none
// followed" (S109-AC7). Nothing here logs a name or a symbol (S109-AC12).
import type { components } from "./types.gen";

export type Followed = components["schemas"]["FollowedV1"];
export type MarketFetch = { kind: "ok"; followed: readonly Followed[] } | { kind: "failed" };

type Fetch = typeof fetch;
const READ_TIMEOUT_MS = 10_000;

export async function fetchMarket(fetchFn: Fetch = fetch): Promise<MarketFetch> {
  try {
    const res = await fetchFn("/api/market", {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (res.status !== 200) return { kind: "failed" };
    const body = (await res.json()) as { followed?: unknown } | null;
    const followed = body?.followed;
    return Array.isArray(followed) && followed.every(looksLikeFollowed) ? { kind: "ok", followed } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

/** Enough of `FollowedV1` to draw a stall and a row. */
export function looksLikeFollowed(v: unknown): v is Followed {
  if (typeof v !== "object" || v === null) return false;
  const f = v as Record<string, unknown>;
  if (typeof f.id !== "string" || typeof f.name !== "string" || typeof f.held !== "boolean") return false;
  if (typeof f.price !== "object" || f.price === null) return false;
  const amount = (f.price as Record<string, unknown>).amount;
  return amount === null || typeof amount === "string";
}

/** The answer holds a price: the server sends none when it is missing or too old, and says why. */
export function hasFreshPrice(f: Followed): boolean {
  return f.price.amount !== null;
}
