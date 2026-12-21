// The upload's rules (S404-T3): which answer the server gave, and the one plain line for it. Pure. The browser counts
// nothing: every number shown came in the answer, and a missing or odd one is a refusal, never a default.
import { uploadWords } from "../data/words/upload";

type Refusal = keyof typeof uploadWords.refused;

export type UploadAnswer =
  | { kind: "stored"; read: number; skipped: number }
  | { kind: "same" }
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

/** The documented answers (plan API contract); anything else is "failed", with nothing claimed. */
export function parseAnswer(status: number, body: unknown): UploadAnswer {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const refused = (code: Refusal, rows: number[] = []): UploadAnswer => ({ kind: "refused", code, rows });
  if (status === 200) {
    if (b.outcome === "same_file") return { kind: "same" };
    if (b.outcome === "stored" && count(b.holdings_read) && count(b.zero_skipped)) {
      return { kind: "stored", read: b.holdings_read, skipped: b.zero_skipped };
    }
    return refused("failed");
  }
  if (status === 401) return { kind: "signedOut" };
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

const put = (s: string, key: string, v: string | number) => s.replace(`{${key}}`, () => String(v));

/** The one line under the menu item. */
export function answerLine(a: UploadAnswer): string {
  switch (a.kind) {
    case "stored": {
      const head = put(a.read === 1 ? uploadWords.readOne : uploadWords.readMany, "n", a.read);
      return a.skipped > 0 ? `${head}. ${put(uploadWords.leftOut, "n", a.skipped)}` : head;
    }
    case "same":
      return uploadWords.sameFile;
    case "confirm":
      return uploadWords.replaceAsk;
    case "signedOut":
      return uploadWords.refused.failed;
    case "refused": {
      const rows = a.rows.length === 0 ? "" : ` ${put(a.rows.length === 1 ? uploadWords.rowsOne : uploadWords.rowsMany, "rows", a.rows.join(", "))}`;
      return `${uploadWords.refused[a.code]}${rows} ${uploadWords.nothingStored}`;
    }
  }
}
