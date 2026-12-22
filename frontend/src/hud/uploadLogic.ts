// The upload's rules (S404-T3): which answer the server gave, and the one plain line for it. Pure. The browser counts
// nothing: every number shown came in the answer, and a missing or odd one is a refusal, never a default.
import { uploadWords } from "../data/words/upload";

type Refusal = keyof typeof uploadWords.refused;

export type UploadAnswer =
  | { kind: "stored"; read: number; skipped: number }
  | { kind: "same"; date: string | null }
  | { kind: "confirm" }
  | { kind: "signedOut" }
  | { kind: "refused"; code: Refusal; rows: number[] };

const LAYOUT_CODES = new Set<string>([
  "empty", "unknown_layout", "missing_field", "not_a_number", "dot_in_number", "negative", "repeated_ticker", "all_zero", "too_many_rows",
]);

/** The menu item shows only for a loaded, real town. Signed out never reaches the page; sample, pending and failed hide it. */
export function showUpload(load: { kind: string; mode?: string }): boolean {
  return load.kind === "ready" && load.mode === "real";
}

export function uploadUrl(confirm: boolean): string {
  return confirm ? "/api/holdings/file?confirm=true" : "/api/holdings/file";
}

const count = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

/** The day (YYYY-MM-DD) of the server's ISO upload time, as stored; anything else is unknown. */
function uploadDay(v: unknown): string | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}(T|$)/.test(v)) return null;
  const day = v.slice(0, 10);
  // A day that does not exist (30 February) does not survive the round trip.
  const at = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(day) ? day : null;
}

/** The documented answers (plan API contract); anything else is "failed", with nothing claimed. */
export function parseAnswer(status: number, body: unknown): UploadAnswer {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const refused = (code: Refusal, rows: number[] = []): UploadAnswer => ({ kind: "refused", code, rows });
  if (status === 200) {
    if (b.outcome === "same_file") return { kind: "same", date: uploadDay(b.last_upload) };
    if (b.outcome === "stored" && count(b.holdings_read) && count(b.zero_skipped)) {
      return { kind: "stored", read: b.holdings_read, skipped: b.zero_skipped };
    }
    return refused("failed");
  }
  if (status === 401) return { kind: "signedOut" };
  // S402's sample write guard answers before the route does (S404-AC8).
  if (status === 403 && typeof b.detail === "string" && b.detail.includes("sample town")) return refused("sample_mode");
  if (status === 409) {
    if (b.error === "confirm_needed") return { kind: "confirm" };
    return b.error === "sample_mode" ? refused("sample_mode") : refused("failed");
  }
  if (status === 413) return refused("too_big");
  if (status === 415) return refused("not_a_file");
  if (status === 422 && typeof b.error === "string" && LAYOUT_CODES.has(b.error)) {
    // Row numbers only: nothing else from the body is ever shown.
    const rows = Array.isArray(b.rows) ? b.rows.filter((r): r is number => Number.isInteger(r) && (r as number) > 0) : [];
    return refused(b.error as Refusal, rows);
  }
  return refused("failed");
}

export function askConfirm(a: UploadAnswer): boolean {
  return a.kind === "confirm";
}

/** A stored file (first upload or confirmed replace) changes the town, so the world answer is asked for again. */
export function redrawsTown(a: UploadAnswer): boolean {
  return a.kind === "stored";
}

/** Esc on the open replace question means "Keep my towers". */
export function escKeeps(key: string, asking: boolean): boolean {
  return asking && key === "Escape";
}

const put = (s: string, key: string, v: string | number) => s.replace(`{${key}}`, () => String(v));

/** The one line under the menu item. */
export function answerLine(a: UploadAnswer): string {
  switch (a.kind) {
    case "stored": {
      const head = put(a.read === 1 ? uploadWords.readOne : uploadWords.readMany, "n", a.read);
      return a.skipped > 0 ? `${head}, ${put(a.skipped === 1 ? uploadWords.leftOutOne : uploadWords.leftOutMany, "n", a.skipped)}` : head;
    }
    case "same":
      return put(uploadWords.sameFile, "date", a.date ?? uploadWords.noDate);
    case "confirm":
      return uploadWords.replaceAsk;
    case "signedOut":
      return uploadWords.refused.failed;
    case "refused": {
      // The spec's sample line stands alone (S404-AC8).
      if (a.code === "sample_mode") return uploadWords.refused.sample_mode;
      const rows = a.rows.length === 0 ? "" : ` ${put(a.rows.length === 1 ? uploadWords.rowsOne : uploadWords.rowsMany, "rows", a.rows.join(", "))}`;
      return `${uploadWords.refused[a.code]}${rows} ${uploadWords.nothingStored}`;
    }
  }
}
