// "Your data" (S905, plan decisions 12 and 13): what each server answer means and the one plain line for it. Pure.
// The screen never claims more than the server said: a file only from a 200 that looks like a copy, a change only from
// its own documented answer, and anything else on a change is "not known".
import { yourDataWords as W } from "../data/words/yourData";

type Refusal = keyof typeof W.refused;

export type SaveAnswer =
  | { kind: "copy"; name: string }
  | { kind: "signedOut" }
  | { kind: "no"; act: "save"; code: "too_many" | "practice" | "failed" | "lost" };

export type ChangeAnswer =
  | { kind: "restored"; day: string | null }
  | { kind: "signedOut" }
  | { kind: "no"; act: "bring"; code: Refusal }
  | { kind: "unknown"; act: "bring" };

export type Answer = SaveAnswer | ChangeAnswer;
export type Step = "choose" | "done";

export const URL_COPY = "/api/my-data";
export const URL_CHANGE = "/api/my-data?confirm=true";

const COPY_HEAD = /^\{\s*"format"\s*:\s*"mr-market-copy-v1"/;
const COPY_NAME = /filename="(mr-market-\d{4}-\d{2}-\d{2}\.json)"/;

const asRecord = (body: unknown) => (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;

/** `head` is the first few characters of the body; `disposition` its Content-Disposition header. */
export function parseSave(status: number, disposition: string | null, head: string): SaveAnswer {
  if (status === 200) {
    const name = COPY_NAME.exec(disposition ?? "")?.[1];
    return name && COPY_HEAD.test(head) ? { kind: "copy", name } : { kind: "no", act: "save", code: "failed" };
  }
  if (status === 401) return { kind: "signedOut" };
  if (status === 429) return { kind: "no", act: "save", code: "too_many" };
  if (status === 404 && head.includes('"sample_mode"')) return { kind: "no", act: "save", code: "practice" };
  return { kind: "no", act: "save", code: "failed" };
}

/** The documented refusals of a bring back (plan "API contracts"), by status. */
const BRING: Record<number, readonly string[]> = {
  400: ["cut_off"],
  409: ["not_empty"],
  413: ["too_big"],
  415: ["not_a_file"],
  422: ["empty", "not_a_copy", "broken_copy"],
  429: ["too_many"],
  500: ["failed"],
};

/** The day in Oslo of the server's ISO time; anything else is unknown. */
function osloDay(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(v)) return null;
  const at = new Date(v);
  if (Number.isNaN(at.getTime())) return null;
  // A day that does not exist (30 February) rolls over instead of failing.
  if (!new Date(`${v.slice(0, 10)}T00:00:00Z`).toISOString().startsWith(v.slice(0, 10))) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

export function parseBring(status: number, body: unknown): ChangeAnswer {
  const b = asRecord(body);
  const no = (code: Refusal): ChangeAnswer => ({ kind: "no", act: "bring", code });
  if (status === 200 && b.outcome === "restored") return { kind: "restored", day: osloDay(b.made_at) };
  if (status === 401) return { kind: "signedOut" };
  // S402's sample write guard answers before the route does.
  if (status === 403 && typeof b.detail === "string" && b.detail.includes("sample town")) return no("practice");
  if (status === 404 && b.error === "sample_mode") return no("practice");
  if (status === 409 && b.error === "confirm_needed") return no("failed");
  if (status === 429) return no("too_many");
  if (typeof b.error === "string" && BRING[status]?.includes(b.error)) return no(b.error as Refusal);
  return { kind: "unknown", act: "bring" };
}

/** After a change, or one that may have happened, the town in memory is stale: closing reloads (plan decision 13). */
export function reloadsOnClose(a: Answer): boolean {
  return a.kind === "restored" || a.kind === "unknown";
}

export function answerLine(a: Answer): string {
  switch (a.kind) {
    case "copy":
      return W.saved;
    case "restored":
      return a.day === null ? W.restoredNoDay : W.restored.replace("{day}", a.day);
    case "unknown":
      return W.bringLost;
    case "signedOut":
      return "";
    case "no":
      if (a.act === "bring") return W.refused[a.code];
      if (a.code === "lost") return W.saveLost;
      return a.code === "failed" ? W.saveFailed : W.refused[a.code];
  }
}

/** The words a step shows besides its one result line, for the panel and the 35-word test. */
export function stepWords(step: Step): string[] {
  return step === "choose" ? [W.title, W.keepPrivate, W.save, W.bring, W.close] : [W.title, W.close];
}
