// The marketplace's calls (S109 plan, API contracts). Same-origin, cookie only. A bad answer is a failure, never "none
// followed" (S109-AC7). The typed text travels in the body, never in an address, and nothing here logs a name or a
// symbol (S109-AC12).
import type { components } from "./types.gen";

export type Followed = components["schemas"]["FollowedV1"];
export type MarketFetch = { kind: "ok"; followed: readonly Followed[] } | { kind: "failed" };

export type Listing = components["schemas"]["ListingV1"];
export type SearchAnswer = { kind: "found"; listings: readonly Listing[] } | Refusal;
export type FollowAnswer = { kind: "followed"; item: Followed } | Refusal;
export type StopAnswer = { kind: "stopped" } | Refusal;
/** A code the server refused with, a lost sign-in, or no usable answer: then nothing is known to have happened. */
export type Refusal = { kind: "refused"; code: string } | { kind: "signedOut" } | { kind: "failed" };

type Fetch = typeof fetch;
const READ_TIMEOUT_MS = 10_000;
const PRESS_TIMEOUT_MS = 30_000; // the server itself waits for the source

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

export async function searchCompanies(text: string, fetchFn: Fetch = fetch): Promise<SearchAnswer> {
  return press(fetchFn, "POST", "/api/market/search", { text }, (status, body) => {
    const listings = (body as { listings?: unknown } | null)?.listings;
    return status === 200 && Array.isArray(listings) && listings.every(looksLikeListing) ? { kind: "found", listings } : null;
  });
}

export async function followCompany(symbol: string, fetchFn: Fetch = fetch): Promise<FollowAnswer> {
  return press(fetchFn, "POST", "/api/market/followed", { symbol }, (status, body) =>
    status === 201 && looksLikeFollowed(body) ? { kind: "followed", item: body } : null,
  );
}

/** Already gone (404) is stopped too. */
export async function stopFollowing(id: string, fetchFn: Fetch = fetch): Promise<StopAnswer> {
  return press(fetchFn, "DELETE", `/api/market/followed/${encodeURIComponent(id)}?confirm=true`, null, (status) =>
    status === 204 || status === 404 ? { kind: "stopped" } : null,
  );
}

async function press<T>(fetchFn: Fetch, method: string, url: string, send: object | null, read: (status: number, body: unknown) => T | null): Promise<T | Refusal> {
  try {
    const res = await fetchFn(url, {
      method,
      credentials: "same-origin",
      headers: send === null ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      ...(send === null ? {} : { body: JSON.stringify(send) }),
      signal: AbortSignal.timeout(PRESS_TIMEOUT_MS),
    });
    if (res.status === 401) return { kind: "signedOut" };
    const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
    const good = read(res.status, body);
    if (good !== null) return good;
    const code = (body as { error?: unknown } | null)?.error;
    if (res.status >= 400 && res.status < 500 && typeof code === "string") return { kind: "refused", code };
  } catch {
    // no answer: nothing is known to have happened
  }
  return { kind: "failed" };
}

function looksLikeListing(v: unknown): v is Listing {
  if (typeof v !== "object" || v === null) return false;
  const l = v as Record<string, unknown>;
  return typeof l.name === "string" && typeof l.symbol === "string" && (l.market === "Oslo" || l.market === "US");
}
