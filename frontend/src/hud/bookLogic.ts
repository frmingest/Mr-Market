// What the Book shows (S108-AC5, AC9; plan decision 11). Pure. "Not read" is never "closed": only a read Book lists
// its pages. Nothing here counts pages.
import type { BookDays, PageKey } from "../api/book";
import { bookWords as W } from "../data/words/book";
import { yardWords } from "../places/practice-yard/words";

export type BookLoad = { readonly kind: "unread" } | { readonly kind: "failed" } | { readonly kind: "ready"; readonly days: BookDays };
export const UNREAD_BOOK: BookLoad = Object.freeze({ kind: "unread" });
export const FAILED_BOOK: BookLoad = Object.freeze({ kind: "failed" });

export interface BookEntry {
  readonly page: PageKey;
  readonly title: string;
  /** How a closed page opens; null when it is open. */
  readonly how: string | null;
}

const WORDS: Readonly<Record<PageKey, { title: string; how: string; lesson: readonly string[] }>> = {
  moods: { ...W.moods, lesson: yardWords.fourDays.lessons },
  look_back: { ...W.lookBack, lesson: [W.lookBack.lesson] },
};
const ORDER: readonly PageKey[] = ["moods", "look_back"];

/** The Book's first view: one line while it is not read, or its two pages. */
export function bookView(load: BookLoad): { readonly line: string | null; readonly entries: readonly BookEntry[] } {
  if (load.kind !== "ready") return { line: load.kind === "failed" ? W.unreadable : W.reading, entries: [] };
  return { line: null, entries: ORDER.map((page) => ({ page, title: WORDS[page].title, how: load.days[page] === null ? WORDS[page].how : null })) };
}

/** One open page: its lesson and its day. Null for a closed page or a Book not read. */
export function pageView(load: BookLoad, page: PageKey): { readonly title: string; readonly lesson: readonly string[]; readonly day: string } | null {
  const day = load.kind === "ready" ? load.days[page] : null;
  return day === null ? null : { title: WORDS[page].title, lesson: WORDS[page].lesson, day: W.opened.replace("{day}", () => day) };
}
