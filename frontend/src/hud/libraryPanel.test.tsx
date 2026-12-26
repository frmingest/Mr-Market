// The library's panel (S110-AC3 to AC6, AC9), drawn to text; the browser test walks up to it. Made-up companies only.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fetchBook, type Book, type Place } from "../api/library";
import { libraryWords as W } from "../data/words/library";
import { Figures, LibraryPanel, type LibraryPanelProps } from "./LibraryPanel";
import { figureRows, placeLine, sourceLink } from "./libraryPanelLogic";

const place = (name: string, state: Place["state"], more: Partial<Place> = {}): Place => ({ id: name, name, state, year: state === "read" ? 2025 : null, too_old: false, newer_refused: false, ...more });
const figures = (over: Record<string, string | null>) =>
  (Object.keys(W.lines) as (keyof typeof W.lines)[]).map((line) => {
    const value = line in over ? over[line]! : "1000000000";
    return { line, value, reason: value === null ? ("not_found" as const) : null };
  });
const book: Book = {
  id: "pip",
  name: "Pip's Lemonade",
  newer_refused: false,
  published_on: "2026-03-20",
  link: "https://newsweb.oslobors.no/message/1",
  years: [
    { year_end: "2025-12-31", currency: "SEK", source: "1", figures: figures({ interest_paid: null, shares: "12345678" }) },
    { year_end: "2024-12-31", currency: "SEK", source: "1", figures: figures({ cash: "950000" }) },
  ],
};
const noop = () => undefined;
const plain = (html: string) => html.replace(/\u00a0/g, " ").replace(/&#x27;/g, "'");
const draw = (companies: LibraryPanelProps["companies"]) => plain(renderToStaticMarkup(<LibraryPanel phone={false} companies={companies} onReread={noop} onClose={noop} />));
const drawBook = (b: Book, phone = false) => plain(renderToStaticMarkup(<Figures book={b} phone={phone} />));

describe("the library's list", () => {
  it("S110-AC3: a line per state", () => {
    const lines = [place("a", "read"), place("b", "not_read"), place("c", "refused"), place("d", "not_oslo"), place("e", "fund"), place("f", "exchange_unknown"), place("g", "read", { year: 2023, too_old: true })].map(placeLine);
    expect(lines).toEqual(["2025", "Not read yet", "Could not be read", "Reports come from Oslo only", "A fund: no report", "Exchange not known", "2023, too old"]);
    expect(placeLine(place("x", "some_new_state" as Place["state"]))).toBe("Not read yet");
  });
  it("S110-AC3: every company is listed in the answer's order, past the shelf's 32 too; only a read one opens", () => {
    const html = draw(Array.from({ length: 40 }, (_, i) => place(`Made Up ${i}`, i % 2 === 0 ? "read" : "refused")));
    expect(html.match(/<li>/g)).toHaveLength(40);
    expect(html.match(/<button/g)).toHaveLength(21); // twenty books and the way out
    expect(html.indexOf("Made Up 2<")).toBeLessThan(html.indexOf("Made Up 10<"));
  });
  it("S110-AC1: nothing held, a list on its way and a failed one read differently", () => {
    const line = (c: LibraryPanelProps["companies"]) => /data-testid="library-none">([^<]*)</.exec(draw(c))![1];
    expect([line([]), line("failed"), line("loading")]).toEqual(["Upload your holdings first", "The library did not answer", W.loading]);
  });
  it("S109-AC16: its panel is drawn as a shelf of books, with a spine for each one read", () => {
    expect(draw([place("a", "read")])).toMatch(/class="[^"]*library-panel[^"]*"[\s\S]*class="[^"]*library-shelf/);
    const css = readFileSync(new URL("./buildings.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.library-panel \.market-head::before \{[^}]*repeating-linear-gradient\([^}]*var\(--book\)/);
    expect(css).toMatch(/\.library-shelf li:has\(\.knock-button\) \{[^}]*var\(--book\)/);
  });
  it("S110-AC3: markup in a name is text", () => {
    expect(draw([place('<img src=x onerror="alert(1)">', "read")])).not.toContain("<img");
  });
});

describe("a company's figures", () => {
  it("S110-AC4: nine figures a year, newest first; a missing one says not found, never 0", () => {
    const rows = figureRows(book).map((r) => ({ ...r, values: r.values.map(plain) }));
    expect(rows.map((r) => r.line)).toEqual(["Operating profit", "Interest paid", "Profit to the owners", "Equity", "Everything it has", "Cash", "Borrowings", "Spent on equipment", "Shares"]);
    expect(rows[1]!.values).toEqual(["not found", "1 000 million"]);
    expect(rows[5]!.values).toEqual(["1 000 million", "0.95 million"]);
    expect(rows[8]!.values[0]).toBe("12.3 million");
    expect(figureRows({ ...book, years: [{ ...book.years[0]!, figures: [] }] }).every((r) => r.values[0] === "not found")).toBe(true);
    const html = drawBook(book);
    expect(html.indexOf("2025")).toBeLessThan(html.indexOf("2024"));
  });
  it("S110-AC5: the currency is named once per year, and not where no money line was found", () => {
    expect(drawBook(book).match(/SEK/g)).toHaveLength(2);
    expect(drawBook({ ...book, years: [{ ...book.years[0]!, currency: null }] })).not.toMatch(/SEK|null/);
  });
  it("S110-AC6: published and linked, in a new tab that is told nothing; an address that is not plain https is never a link", () => {
    const html = drawBook(book);
    expect(html).toContain("Published 20 Mar 2026");
    expect(html).toContain('href="https://newsweb.oslobors.no/message/1" target="_blank" rel="noopener noreferrer"');
    for (const bad of [null, "javascript:alert(1)", "JAVASCRIPT:alert(1)//https://a", "data:text/html,x", "http://newsweb.oslobors.no/a", "https://newsweb.oslobors.no@evil.example/", "https://a\\b", "//evil.example"]) {
      expect(sourceLink(bad), String(bad)).toBeNull();
      expect(drawBook({ ...book, link: bad })).not.toContain("<a");
    }
  });
  it("S110-AC3: a newer report that could not be read is said inside the book", () => {
    expect(drawBook({ ...book, newer_refused: true })).toContain("A newer report could not be read");
    expect(drawBook(book)).not.toContain("A newer report");
  });
  it("S110-AC9: no grade beside a figure: every cell holds its figure alone, and all look the same", () => {
    const cells = [...drawBook(book).matchAll(/<td([^>]*)>([^<]*)<\/td>/g)].filter((c) => c[2] !== "");
    expect(cells).toHaveLength(18);
    for (const [, attributes, text] of cells) {
      expect(attributes).toBe("");
      expect(text).toMatch(/^(-?[\d ]+(\.\d+)?( million)?|not found)$/);
    }
    expect(JSON.stringify(W)).not.toMatch(/%|↑|↓|better|worse|good|bad|grew|fell|strong|weak/i);
  });
  it("S110-AC10: one year at a time on the phone, a button for each; 35 fixed words or fewer", () => {
    const html = drawBook({ ...book, newer_refused: true }, true);
    expect(html.match(/<th scope="col">/g)).toHaveLength(1);
    expect([...html.matchAll(/aria-pressed="(true|false)"[^>]*>(\d+)</g)].map((m) => [m[1], m[2]])).toEqual([["true", "2025"], ["false", "2024"]]);
    expect(drawBook({ ...book, years: book.years.slice(0, 1) }, true)).not.toContain("aria-pressed");
    const fixed = [W.back, W.walkOn, W.newerRefused, W.published.replace("{day}", ""), W.link, W.notFound, ...Object.values(W.lines)].join(" ").trim().split(/\s+/);
    expect(fixed.length).toBeLessThanOrEqual(35);
  });
  it("S110-AC4: a bad body or no answer is a failure; a lost sign-in is told apart", async () => {
    const give = (status: number, body: unknown = null) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
    expect(await fetchBook("pip", give(200, book))).toEqual({ kind: "ok", book });
    expect(await fetchBook("pip", give(401))).toEqual({ kind: "signedOut" });
    for (const f of [give(404, {}), give(500), give(200, {}), give(200, { ...book, years: [] }), give(200, { ...book, years: [{ ...book.years[0], figures: [{ line: "cash", value: 5 }] }] }), (async () => Promise.reject(new Error("offline"))) as typeof fetch]) {
      expect(await fetchBook("pip", f)).toEqual({ kind: "failed" });
    }
    let asked = "";
    await fetchBook("a/b?c", (async (u: string) => ((asked = u), new Response("{}"))) as unknown as typeof fetch);
    expect(asked).toBe("/api/library/a%2Fb%3Fc");
  });
});
