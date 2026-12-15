// One read for the "What changed?" card (S105 plan decisions 5, 7 and 12). Same-origin, cookie only, GET only.
// Any failure, a bad body or a 404 in sample mode is "no card" (S105-AC2): null, never a guess.
import type { WhatChangedAnswer } from "../world/whatChangedLogic";

type Fetch = typeof fetch;

/** The route's answer since the last look's day (no day: no `since`, so no cards), or null. */
export async function fetchWhatChanged(since: string | null, signal?: AbortSignal, fetchFn: Fetch = fetch): Promise<WhatChangedAnswer | null> {
  const url = since === null ? "/api/what-changed" : `/api/what-changed?since=${encodeURIComponent(since)}`;
  try {
    const res = await fetchFn(url, { credentials: "same-origin", headers: { Accept: "application/json" }, signal });
    if (res.status !== 200) return null;
    const body: unknown = await res.json();
    return looksLikeAnswer(body) ? body : null;
  } catch {
    return null;
  }
}

const dayOrNull = (v: unknown): boolean => v === null || typeof v === "string";

/** Enough of `WhatChangedV1` to pick a card; each card's words are checked again by `cardFor`. */
export function looksLikeAnswer(body: unknown): body is WhatChangedAnswer {
  if (typeof body !== "object" || body === null) return false;
  const b = body as Record<string, unknown>;
  if (!dayOrNull(b.today) || !dayOrNull(b.since) || !Array.isArray(b.cards)) return false;
  return b.cards.every((c: unknown) => typeof c === "object" && c !== null && typeof (c as Record<string, unknown>).tower === "string");
}
