// The knock plate's and card's own rules (S107, plan decisions 4 and 5). Pure, no React. In hud/ because hud/ may
// not import world/; world/knockLogic.ts writes the card in this shape.
import { knockWords } from "../data/words/knock";
import { marketWords } from "../data/words/market";
import { peopleWords } from "../data/words/people";
import { stormWords } from "../data/words/storm";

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
  return plateButton("tower", name, false).spoken;
}

/** What the plate can name: a tower is knocked on, a building looked into, a person talked with (S314-AC3), the bell rung (S111-AC13). */
export type PlateKind = "tower" | "market" | "library" | "person" | "bell";

const named = (words: string, name: string): string => words.replace("{name}", () => name);
const BUILDING = { desktop: marketWords.lookInDesktop, phone: marketWords.lookInPhone, spoken: marketWords.lookIn };

/** The button's words for each kind: one row for each, so one more kind is one more row. */
const PLATE_WORDS: Record<PlateKind, { readonly desktop: string; readonly phone: string; readonly spoken: string }> = {
  tower: { desktop: knockWords.knockDesktop, phone: knockWords.knockPhone, spoken: knockWords.knockOn },
  market: BUILDING,
  library: BUILDING,
  person: { desktop: peopleWords.talkDesktop, phone: peopleWords.talkPhone, spoken: peopleWords.talkTo },
  bell: { desktop: stormWords.ringDesktop, phone: stormWords.ringPhone, spoken: stormWords.ringSpoken },
};

export function plateButton(kind: PlateKind, name: string, phone: boolean): { readonly label: string; readonly spoken: string } {
  const words = PLATE_WORDS[kind];
  return { label: phone ? words.phone : words.desktop, spoken: named(words.spoken, name) };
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
