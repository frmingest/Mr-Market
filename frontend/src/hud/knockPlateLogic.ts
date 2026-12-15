// The knock plate's and card's own rules (S107, plan decisions 4 and 5). Pure, no React. In hud/ because hud/ may
// not import world/; world/knockLogic.ts writes the card in this shape.
import { knockWords } from "../data/words/knock";

/** One line of the card: the game words, then the answer's reason as written. */
export interface CardLine {
  readonly head: string;
  readonly reason: string;
}
export interface KnockCard {
  readonly id: string;
  readonly title: string;
  readonly walls: CardLine;
  readonly size: CardLine;
  /** The cart line on Mr Market's tower of the day, else null. */
  readonly cart: string | null;
}

/** The Knock button's spoken name (S107-AC7). A replacer function, so "$&" in a name stays as written. */
export function knockLabel(name: string): string {
  return knockWords.knockOn.replace("{name}", () => name);
}

/** Only K, with no modifier, outside a text field, knocks (S107-AC2, plan decision 5). */
export function isKnockKey(
  code: string | undefined,
  mods: { readonly alt?: boolean; readonly ctrl?: boolean; readonly meta?: boolean; readonly shift?: boolean },
  tagName: string | undefined,
): boolean {
  if (code !== "KeyK") return false;
  if (mods.alt || mods.ctrl || mods.meta || mods.shift) return false;
  const tag = (tagName ?? "").toUpperCase();
  return tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT";
}
