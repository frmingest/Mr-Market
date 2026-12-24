// The library's list (S110 plan, API contracts). Same-origin, cookie only. A bad answer is a failure, never "nothing
// read" (S110-AC2). Nothing here logs a name (S110-AC8).
import type { components } from "./types.gen";

export type Place = components["schemas"]["PlaceV1"];
export type LibraryFetch = { kind: "ok"; companies: readonly Place[] } | { kind: "failed" };

const TIMEOUT_MS = 10_000;

export async function fetchLibrary(fetchFn: typeof fetch = fetch): Promise<LibraryFetch> {
  try {
    const res = await fetchFn("/api/library", {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status !== 200) return { kind: "failed" };
    const companies = ((await res.json()) as { companies?: unknown } | null)?.companies;
    return Array.isArray(companies) && companies.every(looksLikePlace) ? { kind: "ok", companies } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

/** Enough of `PlaceV1` to draw a place and a row. */
export function looksLikePlace(v: unknown): v is Place {
  if (typeof v !== "object" || v === null) return false;
  const p = v as Record<string, unknown>;
  return typeof p.id === "string" && typeof p.name === "string" && typeof p.state === "string" && typeof p.too_old === "boolean";
}
