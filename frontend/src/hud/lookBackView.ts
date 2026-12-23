// What the look-back panel is handed and what it says about a save (S108-AC3, AC4, AC7, AC9). Pure, no React. In hud/
// because hud/ may not import world/; world/lookBackLogic.ts writes the view.
import type { Choice, LookBackSent } from "../api/lookBack";
import { bookWords } from "../data/words/book";
import { lookBackWords as W } from "../data/words/lookBack";
import type { CardWhy } from "./whyFormLogic";

/** One wall in words: what it was, the answer's reason, and the statement's day or that there is none. */
export interface WallSaid {
  readonly head: string;
  readonly reason: string;
  readonly statement: string;
}

export interface LookBackView {
  readonly name: string;
  readonly why: CardWhy;
  readonly then: WallSaid;
  readonly now: WallSaid;
}

/** Where the answer stands. `kept` stays true through a later pick that fails: the earlier one is stored. */
export interface LookBackSave {
  readonly choice: Choice | null;
  readonly state: "none" | "sending" | "kept" | "failed" | "refused";
  /** This look back opened the Book's page, so its one cheer shows. */
  readonly opened: boolean;
}
export const NOT_ANSWERED: LookBackSave = Object.freeze({ choice: null, state: "none", opened: false });

/** After the server's word on `choice`. The pick shown as his is only ever one the server kept. */
export function afterSend(was: LookBackSave, choice: Choice, sent: LookBackSent): LookBackSave {
  if (sent.kind === "kept") return { choice, state: "kept", opened: was.opened || sent.opened };
  return { ...was, state: sent.kind };
}

/**
 * The line about the latest pick, whether a failed one can be sent again, and the page's one cheer. The cheer is apart:
 * once it shows it stays as it is through every later pick, so it is said once (S108-AC8, AC11).
 */
export function sayings(save: LookBackSave): { readonly line: string | null; readonly again: boolean; readonly cheer: string | null } {
  const cheer = save.opened ? bookWords.cheer : null;
  switch (save.state) {
    case "kept":
      return { line: W.kept, again: false, cheer };
    case "failed":
      return { line: bookWords.notSaved, again: true, cheer };
    case "refused":
      return { line: W.closed, again: false, cheer };
    default:
      return { line: null, again: false, cheer };
  }
}
