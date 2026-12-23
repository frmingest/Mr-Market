import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { fetchBook, sendMoods } from "../api/book";
import { bookWords as W } from "../data/words/book";
import { yardWords } from "../places/practice-yard/words";
import { BookPanel } from "./BookPanel";
import { UploadHoldings } from "./UploadHoldings";
import { FAILED_BOOK, UNREAD_BOOK, asksForMoods, bookAfter, bookView, pageView, saveAfter, saveLine, withMoods, type BookLoad, type PageSave } from "./bookLogic";

const ready = (moods: string | null, look_back: string | null): BookLoad => ({ kind: "ready", days: { moods, look_back } });
const draw = (book: BookLoad, page: "moods" | "look_back" | null = null) => renderToStaticMarkup(<BookPanel book={book} onClose={() => {}} initialPage={page} />);
const drawSave = (save: PageSave) => renderToStaticMarkup(<BookPanel book={ready(null, null)} save={save} onClose={() => {}} />);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("the Book's pages", () => {
  it("S108-AC5: open and closed pages: both titles always, how only while closed", () => {
    for (const [moods, lookBack] of [[null, null], ["2026-12-23", null], [null, "2027-06-23"], ["2026-12-23", "2027-06-23"]] as const) {
      expect(bookView(ready(moods, lookBack))).toEqual({
        line: null,
        entries: [
          { page: "moods", title: "Mr Market's moods", how: moods === null ? W.moods.how : null },
          { page: "look_back", title: "Look back", how: lookBack === null ? W.lookBack.how : null },
        ],
      });
    }
  });
  it("S108-AC5: an open page has its lesson and day; a closed one cannot be turned to", () => {
    const book = ready("2026-12-23", null);
    expect(pageView(book, "moods")).toEqual({ title: "Mr Market's moods", lesson: yardWords.fourDays.lessons, day: "Opened on 2026-12-23." });
    expect(pageView(book, "look_back")).toBeNull();
    expect(pageView(ready(null, "2027-06-23"), "look_back")?.lesson).toEqual([W.lookBack.lesson]);
    expect(draw(book)).toContain('data-page="moods"');
    expect(draw(book)).not.toContain('data-page="look_back"');
  });
  it("S108-AC5: one page at a time: a turned page takes the place of the list", () => {
    const html = draw(ready("2026-12-23", "2027-06-23"), "moods");
    expect(html).toContain(yardWords.fourDays.lessons[0]);
    expect(html).not.toContain(W.lookBack.title);
  });
  it("S108-AC9: a Book not read, or that failed, lists no page as open or closed", () => {
    for (const [book, line] of [[UNREAD_BOOK, W.reading], [FAILED_BOOK, "The Book could not be read."]] as const) {
      expect(bookView(book)).toEqual({ line, entries: [] });
      expect(pageView(book, "moods")).toBeNull();
      expect(text(draw(book))).toBe(`Book of Wisdom ${line} Back`);
    }
  });
  it("S108-AC5, S108-AC11: no view says how many, and none passes 35 words", () => {
    const both = ready("2026-12-23", "2027-06-23");
    for (const html of [draw(ready(null, null)), draw(both), draw(both, "moods"), draw(both, "look_back"), draw(FAILED_BOOK), drawSave({ kind: "failed" })]) {
      expect(text(html).replace("2026-12-23", "").replace("2027-06-23", "")).not.toMatch(/\d|%|\b(one|two|both) (of|pages?)\b/i);
      expect(text(html).split(" ").length).toBeLessThanOrEqual(35);
    }
  });
  it("S108-AC11: the dialog is named by its heading", () => {
    expect(draw(ready(null, null))).toMatch(/<dialog[^>]*aria-labelledby="book-title"/);
  });
});

describe("the moods page opens", () => {
  it("S108-AC6, S108-AC8: the first opening cheers once; one already open says its day; a failure offers another try", () => {
    expect(saveLine(saveAfter({ kind: "open", day: "2026-12-23", first: true }, ready("2026-12-23", null)))).toEqual({ line: "A new page in your Book.", again: false });
    expect(saveLine(saveAfter({ kind: "open", day: "2026-12-23", first: false }, ready("2026-12-23", null)))).toEqual({ line: "Opened on 2026-12-23.", again: false });
    expect(saveLine(saveAfter({ kind: "failed" }, ready(null, null)))).toEqual({ line: "Not saved.", again: true });
    expect(saveAfter({ kind: "failed" }, FAILED_BOOK)).toEqual({ kind: "failed" });
    expect(saveAfter({ kind: "failed" }, ready("2026-12-23", null)), "seen open meanwhile").toEqual({ kind: "none" });
    expect(text(drawSave({ kind: "failed" }))).toContain("Not saved. Try again");
    for (const kind of ["none", "sending"] as const) expect(saveLine({ kind })).toEqual({ line: null, again: false });
  });
  it("S108-AC8, S108-AC9: only a read Book shows a page open; an open page keeps its day and is not asked for; a retry may ask while the Book is not read", () => {
    expect(withMoods(ready(null, null), "2026-12-23")).toEqual(ready("2026-12-23", null));
    expect(withMoods(ready("2026-12-23", null), "2027-01-01")).toEqual(ready("2026-12-23", null));
    for (const b of [UNREAD_BOOK, FAILED_BOOK]) expect(withMoods(b, "2026-12-23")).toBe(b);
    expect([ready(null, null), ready("2026-12-23", null), UNREAD_BOOK, FAILED_BOOK].map(asksForMoods)).toEqual([true, false, true, true]);
  });
  it("S108-AC9: an older read never closes a page the server has just opened", () => {
    const read = { kind: "ok", days: { moods: null, look_back: null } } as const;
    expect(bookAfter(read, null)).toEqual(ready(null, null));
    expect(bookAfter(read, "2026-12-23")).toEqual(ready("2026-12-23", null));
    expect(bookAfter({ kind: "failed" }, "2026-12-23")).toBe(FAILED_BOOK);
  });
  it("S108-AC6: the way in stands on the moods page, closed or open, and not without a read Book", () => {
    const button = ">Watch his four days</button>";
    expect(draw(ready(null, null))).toContain(button);
    expect(draw(ready("2026-12-23", null), "moods")).toContain(button);
    expect(draw(ready("2026-12-23", "2027-06-23"), "look_back")).not.toContain(button);
    expect(draw(FAILED_BOOK)).not.toContain(button);
  });
  it("S108-AC6: the four days in the Book say Practice", () => {
    const html = renderToStaticMarkup(<BookPanel book={ready(null, null)} onClose={() => {}} initiallyPlaying />);
    expect(text(html)).toMatch(/^Practice Mr Market's four days Monday/);
  });
});

describe("the Book's words", () => {
  it("S108-AC11: words: no count, praise or blame, and 12 words a line at most", () => {
    const all: string[] = [];
    const walk = (v: unknown) => (typeof v === "string" ? all.push(v) : Object.values(v as object).forEach(walk));
    walk(W);
    expect(all.length).toBeGreaterThan(8);
    for (const s of all) {
      expect(s, s).not.toMatch(/\d|well done|great|good|clever|bravo|wrong|bad|fail|streak|score|point|level|percent|%/i);
      expect(s.split(" ").length, s).toBeLessThanOrEqual(12);
    }
  });
});

describe("the menu", () => {
  it("S108-AC5: the open menu holds the upload, then the Book; hidden, it holds nothing", () => {
    const html = renderToStaticMarkup(<UploadHoldings show initiallyOpen />);
    expect(html.indexOf("Upload your holdings file")).toBeGreaterThan(0);
    expect(html.indexOf(">Book of Wisdom<")).toBeGreaterThan(html.indexOf("Upload your holdings file"));
    expect(renderToStaticMarkup(<UploadHoldings show={false} initiallyOpen />)).toBe("");
  });
});

describe("reading the Book", () => {
  const answer = (status: number, body: unknown) => (async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })) as unknown as typeof fetch;
  const page = (p: string, opened_on: unknown) => ({ page: p, opened_on });
  it("S108-AC5: reads each page's day, whatever the order", async () => {
    expect(await fetchBook(answer(200, { pages: [page("look_back", null), page("moods", "2026-12-23")] }))).toEqual({ kind: "ok", days: { moods: "2026-12-23", look_back: null } });
  });
  it("S108-AC9: an odd, partial or refused answer is a failure, never a closed page", async () => {
    const whole = [page("moods", null), page("look_back", null)];
    for (const [status, body] of [[500, { error: "failed" }], [401, {}], [404, { pages: whole }], [200, "not json"], [200, null], [200, {}], [200, { pages: "x" }], [200, { pages: [] }], [200, { pages: [whole[0]] }], [200, { pages: [page("moods", 7), whole[1]] }], [200, { pages: [{ page: "moods" }, whole[1]] }], [200, { pages: [page("moods", "soon"), whole[1]] }]] as const) {
      expect(await fetchBook(answer(status, body)), JSON.stringify([status, body])).toEqual({ kind: "failed" });
    }
    expect(await fetchBook((async () => { throw new Error("offline"); }) as unknown as typeof fetch)).toEqual({ kind: "failed" });
  });
  it("S108-AC10: opening the moods page sends no body; an odd answer is not saved", async () => {
    const seen: RequestInit[] = [];
    const good = (async (_: string, init: RequestInit) => {
      seen.push(init);
      return new Response(JSON.stringify({ opened_on: "2026-12-23", opened: true }));
    }) as unknown as typeof fetch;
    expect(await sendMoods(good)).toEqual({ kind: "open", day: "2026-12-23", first: true });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ method: "PUT" });
    expect(seen[0]).not.toHaveProperty("body");
    for (const [status, body] of [[500, {}], [403, { opened_on: "2026-12-23", opened: true }], [200, null], [200, { opened: true }], [200, { opened_on: "soon", opened: true }], [200, { opened_on: "2026-12-23" }]] as const) {
      expect(await sendMoods(answer(status, body)), JSON.stringify([status, body])).toEqual({ kind: "failed" });
    }
  });
});
