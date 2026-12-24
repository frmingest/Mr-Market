// The library's list and one company's figures (S110 plan, API contracts). Same-origin, cookie only. A bad answer is a failure, never "nothing
// read" (S110-AC2). Nothing here logs a name (S110-AC8).
import type { components } from "./types.gen";

export type Place = components["schemas"]["PlaceV1"];
export type Book = components["schemas"]["LibraryBookV1"];
export type LibraryFetch = { kind: "ok"; companies: readonly Place[] } | { kind: "failed" };

export type BookFetch = { kind: "ok"; book: Book } | { kind: "signedOut" } | { kind: "failed" };

const TIMEOUT_MS = 10_000;

const read = (fetchFn: typeof fetch, url: string) =>
  fetchFn(url, { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });

export async function fetchLibrary(fetchFn: typeof fetch = fetch): Promise<LibraryFetch> {
  try {
    const res = await read(fetchFn, "/api/library");
    if (res.status !== 200) return { kind: "failed" };
    const companies = ((await res.json()) as { companies?: unknown } | null)?.companies;
    return Array.isArray(companies) && companies.every(looksLikePlace) ? { kind: "ok", companies } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

export async function fetchBook(id: string, fetchFn: typeof fetch = fetch): Promise<BookFetch> {
  try {
    const res = await read(fetchFn, `/api/library/${encodeURIComponent(id)}`);
    if (res.status === 401) return { kind: "signedOut" };
    const book: unknown = res.status === 200 ? await res.json() : null;
    return looksLikeBook(book) ? { kind: "ok", book } : { kind: "failed" };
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

const textOrNull = (v: unknown): boolean => v === null || typeof v === "string";

/** Enough of `LibraryBookV1` to print it: every year with its day, and every figure a text or null. */
export function looksLikeBook(v: unknown): v is Book {
  if (typeof v !== "object" || v === null) return false;
  const b = v as Record<string, unknown>;
  if (typeof b.name !== "string" || typeof b.published_on !== "string" || !textOrNull(b.link) || !Array.isArray(b.years) || b.years.length === 0) return false;
  return b.years.every((y: Record<string, unknown> | null) => {
    if (typeof y !== "object" || y === null || typeof y.year_end !== "string" || !textOrNull(y.currency) || !Array.isArray(y.figures)) return false;
    return y.figures.every((f: Record<string, unknown> | null) => typeof f === "object" && f !== null && typeof f.line === "string" && textOrNull(f.value));
  });
}
