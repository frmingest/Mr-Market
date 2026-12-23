// The whys calls (S104 plan, API contracts). Same-origin, cookie only. His words travel in the body, never in an
// address, and nothing here logs or stores them (S104-AC7). A bad answer is a failure, never "no why" (S104-AC6).
import type { components } from "./types.gen";

export type Why = components["schemas"]["WhyV1"];

export type WhysFetch = { kind: "ok"; whys: readonly Why[] } | { kind: "failed" };
export type WhySent =
  | { kind: "stored"; why: Why }
  | { kind: "refused"; code: string }
  | { kind: "failed"; signedOut: boolean };

type Fetch = typeof fetch;
const URL = "/api/whys";
const READ_TIMEOUT_MS = 10_000;
const SEND_TIMEOUT_MS = 15_000; // a stalled phone line ends as "Not saved", never as a silent form

export async function fetchWhys(fetchFn: Fetch = fetch): Promise<WhysFetch> {
  try {
    const res = await fetchFn(URL, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (res.status !== 200) return { kind: "failed" };
    const body = (await res.json()) as { whys?: unknown } | null;
    const whys = body?.whys;
    return Array.isArray(whys) && whys.every(looksLikeWhy) ? { kind: "ok", whys } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

export async function sendWhy(company: string, why: string, wrongIf: string, fetchFn: Fetch = fetch): Promise<WhySent> {
  try {
    const res = await fetchFn(URL, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ company, why, wrong_if: wrongIf }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (res.status === 401) return { kind: "failed", signedOut: true };
    const body: unknown = await res.json();
    if (res.status === 201 && looksLikeWhy(body)) return { kind: "stored", why: body };
    const code = typeof body === "object" && body !== null ? (body as Record<string, unknown>).error : null;
    if (res.status === 422 && typeof code === "string") return { kind: "refused", code };
  } catch {
    // no answer, or not JSON: not saved as far as we know
  }
  return { kind: "failed", signedOut: false };
}

/** Enough of `WhyV1` to show it. */
export function looksLikeWhy(v: unknown): v is Why {
  if (typeof v !== "object" || v === null) return false;
  const w = v as Record<string, unknown>;
  return ["id", "company", "why", "wrong_if", "written_on"].every((k) => typeof w[k] === "string");
}
