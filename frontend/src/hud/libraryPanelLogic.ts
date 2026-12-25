// The library panel's own rules (S110-AC3 to AC6, AC9). Pure, no React. Every outside word is passed on as plain text.
// A figure stands alone: nothing here compares two years or grades one.
import type { Book, Place } from "../api/library";
import { figureText } from "../data/format";
import { libraryWords as W } from "../data/words/library";

/** What the list says beside a company: its newest year read, or why there is none. */
export function placeLine(p: Place): string {
  if (p.state === "read") {
    if (p.year === null) return W.states.not_read;
    return p.too_old ? W.tooOld.replace("{year}", String(p.year)) : String(p.year);
  }
  return W.states[p.state] ?? W.states.not_read;
}

export interface FigureRow {
  readonly line: string;
  /** One text per year, in the years' order; "not found" where the report had none, never 0. */
  readonly values: readonly string[];
}

/** The book as a table: a row for each of the nine lines, a column for each year. */
export function figureRows(book: Book): readonly FigureRow[] {
  return (Object.keys(W.lines) as (keyof typeof W.lines)[]).map((line) => ({
    line: W.lines[line],
    values: book.years.map((y) => figureText(y.figures.find((f) => f.line === line)?.value, line === "shares") ?? W.notFound),
  }));
}

/** A year and its currency, as in "2025 NOK": named once a year, and not at all where no money line was found. */
export function yearHead(y: Book["years"][number]): { year: string; currency: string } {
  return { year: y.year_end.slice(0, 4), currency: y.currency ?? "" };
}

/** The announcement's address, or null. The server sends Newsweb's own pages only (S110 plan decision 6), and the bundle
 * names no outside host; here anything but plain https is refused, so an address can never run as a script. */
export function sourceLink(link: string | null): string | null {
  return link !== null && /^https:\/\/[^\s@\\]+$/.test(link) ? link : null;
}
