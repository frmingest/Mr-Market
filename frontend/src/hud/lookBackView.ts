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

/** The lines under the answers, and whether the failed one can be sent again. */
export function sayings(save: LookBackSave): { readonly lines: readonly string[]; readonly again: boolean } {
  switch (save.state) {
    case "kept":
      return { lines: save.opened ? [W.kept, bookWords.cheer] : [W.kept], again: false };
    case "failed":
      return { lines: [bookWords.notSaved], again: true };
    case "refused":
      return { lines: [W.closed], again: false };
    default:
      return { lines: [], again: false };
  }
}
