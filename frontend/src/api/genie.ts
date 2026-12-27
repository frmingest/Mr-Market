// The Genie's three requests (S408 plan, "API contracts"). Same-origin, cookie only. A bad or partial answer is a
// failure, never "nothing stored" (rule 2). Nothing here logs a name, a line or a figure.
import type { components } from "./types.gen";

export type Genie = components["schemas"]["GenieV1"];
export type Company = components["schemas"]["GenieCompanyV1"];
export type Reading = components["schemas"]["GenieReadingV1"];
export type Refused = components["schemas"]["GenieRefusedV1"]["error"];
export type WishTarget = { company: string } | { all: true };

export type ListFetch = { kind: "ok"; genie: Genie } | { kind: "signedOut" } | { kind: "failed" };
export type ReadingFetch = { kind: "ok"; reading: Reading } | { kind: "none" } | { kind: "signedOut" } | { kind: "failed" };
export type WishAnswer = { kind: "asked"; asked: number } | { kind: "refused"; error: Refused } | { kind: "signedOut" } | { kind: "failed" };

const TIMEOUT_MS = 10_000;

/** One request, given up after ten seconds or when the caller cancels it. */
async function ask(fetchFn: typeof fetch, url: string, init: RequestInit, cancel?: AbortSignal): Promise<{ status: number; body: unknown }> {
  const stop = new AbortController();
  const abort = () => stop.abort();
  const timer = setTimeout(abort, TIMEOUT_MS);
  cancel?.addEventListener("abort", abort);
  try {
    const res = await fetchFn(url, { ...init, credentials: "same-origin", cache: "no-store", signal: stop.signal });
    return { status: res.status, body: await res.json().catch(() => null) };
  } finally {
    clearTimeout(timer);
    cancel?.removeEventListener("abort", abort);
  }
}

const GET = { headers: { Accept: "application/json" } };

type Loose = Record<string, unknown>;
const record = (v: unknown): v is Loose => typeof v === "object" && v !== null;

function looksLikeCompany(v: unknown): boolean {
  return record(v) && typeof v.id === "string" && typeof v.name === "string" && typeof v.state === "string" && (v.reading_on === null || typeof v.reading_on === "string");
}

function looksLikeGenie(v: unknown): v is Genie {
  return record(v) && typeof v.on === "boolean" && typeof v.helper === "string" && Array.isArray(v.companies) && v.companies.every(looksLikeCompany);
}

const looksLikeLine = (v: unknown): boolean => record(v) && typeof v.text === "string" && Array.isArray(v.facts);

function looksLikeReading(v: unknown): v is Reading {
  if (!record(v) || typeof v.made_on !== "string" || typeof v.model !== "string" || typeof v.current !== "boolean" || typeof v.older !== "boolean" || typeof v.left_out !== "number") return false;
  const parts = v.parts;
  if (!record(parts) || !["strong", "weak", "missing", "ask_next"].every((p) => Array.isArray(parts[p]) && (parts[p] as unknown[]).every(looksLikeLine))) return false;
  return Array.isArray(v.facts) && v.facts.every((f) => record(f) && typeof f.number === "number" && typeof f.text === "string");
}

export async function fetchGenie(cancel?: AbortSignal, fetchFn: typeof fetch = fetch): Promise<ListFetch> {
  try {
    const { status, body } = await ask(fetchFn, "/api/genie", GET, cancel);
    if (status === 401) return { kind: "signedOut" };
    return status === 200 && looksLikeGenie(body) ? { kind: "ok", genie: body } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

export async function fetchReading(id: string, cancel?: AbortSignal, fetchFn: typeof fetch = fetch): Promise<ReadingFetch> {
  try {
    const { status, body } = await ask(fetchFn, `/api/genie/${encodeURIComponent(id)}`, GET, cancel);
    if (status === 401) return { kind: "signedOut" };
    if (status === 404 && record(body) && body.error === "no_reading") return { kind: "none" };
    return status === 200 && looksLikeReading(body) ? { kind: "ok", reading: body } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

export async function sendWish(wish: WishTarget, fetchFn: typeof fetch = fetch): Promise<WishAnswer> {
  try {
    const { status, body } = await ask(fetchFn, "/api/genie/wishes", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(wish) });
    if (status === 401) return { kind: "signedOut" };
    if (!record(body)) return { kind: "failed" };
    if (status === 202 && typeof body.asked === "number") return { kind: "asked", asked: body.asked };
    return typeof body.error === "string" && body.error !== "failed" ? { kind: "refused", error: body.error as Refused } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
