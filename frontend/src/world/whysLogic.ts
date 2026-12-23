// The whys the browser holds, and a tower's why as its card shows it (S104-AC1, AC6; plan decision 8). Pure.
// "Not read" is never "no why": only `ready` says a tower has none and offers the button.
import type { Why } from "../api/whys";
import { whyWords as W } from "../data/words/why";
import type { CardWhy } from "../hud/whyFormLogic";

export type WhysLoad =
  /** Not the real town, or no town yet: nothing is asked for and nothing is shown. */
  | { readonly kind: "off" }
  | { readonly kind: "unread" }
  | { readonly kind: "failed" }
  | { readonly kind: "ready"; readonly whys: ReadonlyMap<string, Why> };

export const OFF: WhysLoad = Object.freeze({ kind: "off" });
export const UNREAD: WhysLoad = Object.freeze({ kind: "unread" });
export const FAILED: WhysLoad = Object.freeze({ kind: "failed" });

/** The answer holds one current why per company. */
export function readyWith(whys: readonly Why[]): WhysLoad {
  return { kind: "ready", whys: new Map(whys.map((w) => [w.company, w])) };
}

/** The same load with a why just stored on top. Whys not read stay not read. */
export function withStored(load: WhysLoad, why: Why): WhysLoad {
  if (load.kind !== "ready") return load;
  return { kind: "ready", whys: new Map(load.whys).set(why.company, why) };
}

/** A failed ask keeps what was read before only when no town changed since (`keep`). */
export function afterFailure(load: WhysLoad, keep: boolean): WhysLoad {
  return keep && load.kind === "ready" ? load : FAILED;
}

/** The why part of one tower's card, or null when there is nothing to say yet. */
export function whyCard(load: WhysLoad, company: string): CardWhy | null {
  if (load.kind === "off" || load.kind === "unread") return null;
  if (load.kind === "failed") return { line: W.unreadable, lines: null, button: null };
  const w = load.whys.get(company);
  if (w === undefined) return { line: W.none, lines: null, button: W.open };
  return {
    line: W.pinned.replace("{day}", () => w.written_on),
    lines: { why: w.why, wrongIf: w.wrong_if },
    button: W.openAgain,
  };
}
