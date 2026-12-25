// The why form's and card's own rules (S104, plan decisions 5, 11 and 15). Pure, no React. In hud/ because hud/ may
// not import world/; world/whysLogic.ts writes the card in this shape. The server checks every line again (S104-AC3).
import { whyWords } from "../data/words/why";

export const MAX_LINE = 280;

/** What the owner has typed for one company, as typed. Held in memory only, never in browser storage (S104-AC7). */
export interface WhyDraft {
  readonly why: string;
  readonly wrongIf: string;
}
export const EMPTY_DRAFT: WhyDraft = Object.freeze({ why: "", wrongIf: "" });

/** The why part of a tower's card. */
export interface CardWhy {
  /** "No why pinned yet.", the day it was pinned, or that the whys could not be read. */
  readonly line: string;
  /** The current why's two lines, as the server gave them; null when there is none. */
  readonly lines: WhyDraft | null;
  /** The button that opens the form, or null while the whys are not known. */
  readonly button: string | null;
  /** A look back is due: the line that says so, and its button (S108-AC2). Absent when none is. */
  readonly lookBack?: { readonly line: string; readonly button: string };
}

/** Where one company's save stands: on its way, or what came back when nothing was stored. */
export type WhySave =
  | { readonly kind: "sending" }
  | { readonly kind: "refused"; readonly code: string }
  | { readonly kind: "failed"; readonly signedOut: boolean };

export interface Problems {
  readonly why: string | null;
  readonly wrongIf: string | null;
  /** The line under the form when saving failed. */
  readonly save: string | null;
}
export const NO_PROBLEMS: Problems = Object.freeze({ why: null, wrongIf: null, save: null });

/** The line as the server will judge it: breaks become spaces, hidden characters go, spaces fold, ends are trimmed. */
export function cleanLine(raw: string): string {
  return raw
    .replace(/\s/gu, " ")
    .replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, "")
    .replace(/ +/g, " ")
    .trim();
}

function lineProblem(raw: string): string | null {
  const length = [...cleanLine(raw)].length; // code points, as the server judges it
  if (length === 0) return whyWords.empty;
  return length > MAX_LINE ? whyWords.long : null;
}

/** What is wrong with the draft before it is sent; `NO_PROBLEMS` when it may go. */
export function checkDraft(d: WhyDraft): Problems {
  const why = lineProblem(d.why);
  const wrongIf = lineProblem(d.wrongIf);
  return why === null && wrongIf === null ? NO_PROBLEMS : { why, wrongIf, save: null };
}

/** The lines for a save that stored nothing; none before a save or while it is on its way. A code the form does not know reads as "Not saved." */
export function problemsOf(r: WhySave | null): Problems {
  if (r === null || r.kind === "sending") return NO_PROBLEMS;
  if (r.kind === "failed") {
    return { ...NO_PROBLEMS, save: r.signedOut ? `${whyWords.notSaved} ${whyWords.signedOut}` : whyWords.notSaved };
  }
  switch (r.code) {
    case "why_empty":
      return { ...NO_PROBLEMS, why: whyWords.empty };
    case "why_long":
      return { ...NO_PROBLEMS, why: whyWords.long };
    case "wrong_if_empty":
      return { ...NO_PROBLEMS, wrongIf: whyWords.empty };
    case "wrong_if_long":
      return { ...NO_PROBLEMS, wrongIf: whyWords.long };
    default:
      return { ...NO_PROBLEMS, save: whyWords.notSaved };
  }
}
