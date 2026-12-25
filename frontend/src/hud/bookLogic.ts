// What the Book shows (S108-AC5, AC9; plan decision 11). Pure. "Not read" is never "closed": only a read Book lists
// its pages. Nothing here counts pages.
import type { BookDays, BookFetch, PageKey, PageSent } from "../api/book";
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

/** A page turns as the Book opens (`was` undefined) and on the way to another page; going back to the list is quiet (S315-AC10). */
export function turnsAPage(was: PageKey | null | undefined, at: PageKey | null): boolean {
  return was === undefined || (at !== null && at !== was);
}

/** One open page: its lesson and its day. Null for a closed page or a Book not read. */
export function pageView(load: BookLoad, page: PageKey): { readonly title: string; readonly lesson: readonly string[]; readonly day: string } | null {
  const day = load.kind === "ready" ? load.days[page] : null;
  return day === null ? null : { title: WORDS[page].title, lesson: WORDS[page].lesson, day: W.opened.replace("{day}", () => day) };
}

/** Where the saving of the moods page stands. `kept`: it was open already, as after a save whose answer was lost. */
export type PageSave =
  | { readonly kind: "none" }
  | { readonly kind: "sending" }
  | { readonly kind: "failed" }
  | { readonly kind: "opened" }
  | { readonly kind: "kept"; readonly day: string };
export const NO_SAVE: PageSave = Object.freeze({ kind: "none" });

/** `load` is the Book as it stands now: a save that failed says nothing once the page is seen open. */
export function saveAfter(sent: PageSent, load: BookLoad): PageSave {
  if (sent.kind === "failed") return asksForMoods(load) ? { kind: "failed" } : NO_SAVE;
  return sent.first ? { kind: "opened" } : { kind: "kept", day: sent.day };
}

/** The Book with the moods page open, once the server says so and never before (S108-AC9). */
export function withMoods(load: BookLoad, day: string): BookLoad {
  return load.kind === "ready" ? { kind: "ready", days: { ...load.days, moods: load.days.moods ?? day } } : load;
}

/** The Book after a read. A day the server gave for a save outlives an older read that still says closed. */
export function bookAfter(read: BookFetch, savedDay: string | null): BookLoad {
  if (read.kind === "failed") return FAILED_BOOK;
  const book: BookLoad = { kind: "ready", days: read.days };
  return savedDay === null ? book : withMoods(book, savedDay);
}

/** An open page stays as it is, so it is not asked for again (S108-AC8). A Book not read may be asked: a retry must send. */
export function asksForMoods(load: BookLoad): boolean {
  return load.kind !== "ready" || load.days.moods === null;
}

/** The one line about a save, and whether it can be tried again. */
export function saveLine(save: PageSave): { readonly line: string | null; readonly again: boolean } {
  switch (save.kind) {
    case "opened":
      return { line: W.cheer, again: false };
    case "kept":
      return { line: W.opened.replace("{day}", () => save.day), again: false };
    case "failed":
      return { line: W.notSaved, again: true };
    default:
      return { line: null, again: false };
  }
}
