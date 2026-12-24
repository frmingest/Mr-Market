// The Book's calls (S108 plan, API contracts). Same-origin, cookie only. An odd answer is a failure, never a closed
// page (S108-AC9).
import type { components } from "./types.gen";

export type PageKey = components["schemas"]["BookPageV1"]["page"];
/** The Oslo day each page opened, or null while it is closed. */
export type BookDays = Readonly<Record<PageKey, string | null>>;
export type BookFetch = { kind: "ok"; days: BookDays } | { kind: "failed" };

/** The page's day; `first` only when this very call opened it, so one cheer shows (S108-AC8). */
export type PageSent = { kind: "open"; day: string; first: boolean } | { kind: "failed" };

type Fetch = typeof fetch;
const READ_TIMEOUT_MS = 10_000;
const SEND_TIMEOUT_MS = 15_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function fetchBook(fetchFn: Fetch = fetch): Promise<BookFetch> {
  try {
    const res = await fetchFn("/api/book", {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (res.status !== 200) return { kind: "failed" };
    const pages = ((await res.json()) as { pages?: unknown } | null)?.pages;
    const moods = dayOf(pages, "moods");
    const look_back = dayOf(pages, "look_back");
    return moods === undefined || look_back === undefined ? { kind: "failed" } : { kind: "ok", days: { moods, look_back } };
  } catch {
    return { kind: "failed" };
  }
}

/** Asks the server to open the moods page. No body: no practice answer is ever sent (S108-AC10). */
export async function sendMoods(fetchFn: Fetch = fetch): Promise<PageSent> {
  try {
    const res = await fetchFn("/api/book/moods", {
      method: "PUT",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (res.status !== 200) return { kind: "failed" };
    const body = (await res.json()) as { opened_on?: unknown; opened?: unknown } | null;
    if (typeof body?.opened_on === "string" && DAY.test(body.opened_on) && typeof body.opened === "boolean") {
      return { kind: "open", day: body.opened_on, first: body.opened };
    }
  } catch {
    // no answer, or not JSON: not saved as far as we know
  }
  return { kind: "failed" };
}

/** A page's day, null while closed, or undefined when the answer does not say. */
function dayOf(pages: unknown, page: PageKey): string | null | undefined {
  if (!Array.isArray(pages)) return undefined;
  const found = pages.find((p) => typeof p === "object" && p !== null && (p as Record<string, unknown>).page === page) as Record<string, unknown> | undefined;
  const day = found?.opened_on;
  return day === null || (typeof day === "string" && DAY.test(day)) ? day : undefined;
}
