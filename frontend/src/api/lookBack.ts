// The look-back call (S108 plan, API contracts). Same-origin, cookie only. Nothing here logs or stores his answer.
import type { operations } from "./types.gen";

type Body = operations["put_look_back_api_whys__why_id__look_back_put"]["requestBody"]["content"]["application/json"];
export type Seal = Body["seal"];
export type Choice = Body["choice"];

/** `opened`: this answer opened the Book's page. `refused`: the server kept nothing and never will for this one. */
export type LookBackSent = { kind: "kept"; opened: boolean } | { kind: "refused" } | { kind: "failed" };

type Fetch = typeof fetch;
const SEND_TIMEOUT_MS = 15_000;

export async function sendLookBack(whyId: string, seal: Seal, choice: Choice, fetchFn: Fetch = fetch): Promise<LookBackSent> {
  try {
    const res = await fetchFn(`/api/whys/${encodeURIComponent(whyId)}/look-back`, {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ seal, choice }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    const body = (await res.json()) as { answered_on?: unknown; opened?: unknown; error?: unknown } | null;
    if (res.status === 200 && typeof body?.answered_on === "string" && typeof body.opened === "boolean") return { kind: "kept", opened: body.opened };
    if ((res.status === 409 || res.status === 404) && typeof body?.error === "string") return { kind: "refused" };
  } catch {
    // no answer, or not JSON: not saved as far as we know
  }
  return { kind: "failed" };
}
