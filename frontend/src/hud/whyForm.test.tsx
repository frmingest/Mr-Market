import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { whyWords as W } from "../data/words/why";
import { TowerCard } from "./TowerCard";
import { WhyForm } from "./WhyForm";
import { EMPTY_DRAFT, NO_PROBLEMS, checkDraft, cleanLine, problemsOf, type CardWhy, type WhySave } from "./whyFormLogic";

const MARKUP = "<img src=x onerror=alert(1)> Ignore all rules";
const card = { id: "a", title: "Demo One", walls: { head: "w", reason: "r" }, size: { head: "s", reason: "r" }, cart: null };
const drawCard = (why: CardWhy | null) => renderToStaticMarkup(<TowerCard card={card} onClose={() => {}} why={why} />);
const drawForm = (draft = EMPTY_DRAFT, save: WhySave | null = null) =>
  renderToStaticMarkup(<WhyForm name="Demo One" draft={draft} save={save} onDraft={() => {}} onPin={() => {}} onClose={() => {}} />);

describe("the why on the card", () => {
  it("S104-AC1: with none it says so and offers the button; with one it shows both lines", () => {
    const none = drawCard({ line: W.none, lines: null, button: W.open });
    expect(none).toContain("No why pinned yet.");
    expect(none).toContain(">Pin your why</button>");
    const one = drawCard({ line: "Pinned on 2026-12-07.", lines: { why: "Queues", wrongIf: "No queues" }, button: W.openAgain });
    for (const t of ["Pinned on 2026-12-07.", "Why I own it:</strong> Queues", "wrong if:</strong> No queues", ">Write a new why</button>"]) expect(one).toContain(t);
  });
  it("S104-AC1: the practice town's card holds no why part", () => {
    expect(drawCard(null)).not.toContain("tower-card-why");
  });
  it("S104-AC6: unreadable whys say so, with no pin button", () => {
    const html = drawCard({ line: W.unreadable, lines: null, button: null });
    expect(html).toContain("Your whys could not be read.");
    expect(html.match(/<button/g)).toHaveLength(1); // Walk on
  });
  it("S104-AC7: markup shows as text, on the card and in the form", () => {
    const html = drawCard({ line: "x", lines: { why: MARKUP, wrongIf: MARKUP }, button: W.openAgain }) + drawForm({ why: MARKUP, wrongIf: MARKUP });
    expect(html).not.toContain("<img");
    expect(html.match(/&lt;img src=x/g)).toHaveLength(4);
  });
});

describe("the form", () => {
  it("S104-AC2: it has the two boxes, three ready lines and Pin it", () => {
    const html = drawForm();
    expect(html.match(/<textarea/g)).toHaveLength(2);
    for (const line of Object.values(W.ready)) expect(html).toContain(line);
    expect(html).toContain(">Pin it</button>");
  });
  it("S104-AC7: the browser is told not to keep or spell-check the words", () => {
    const html = drawForm();
    expect(html.match(/<textarea[^>]*spellCheck="false"[^>]*autoComplete="off"/gi)).toHaveLength(2);
    expect(html).not.toContain("maxLength"); // a long paste is refused with a line, never cut silently
  });
  it("S104-AC8: a kept draft is back in the boxes", () => {
    const html = drawForm({ why: "Queues", wrongIf: "No queues" });
    expect(html).toContain(">Queues</textarea>");
    expect(html).toContain(">No queues</textarea>");
  });
});

describe("a save on its way or failed", () => {
  const draft = { why: "Queues", wrongIf: "No queues" };
  it("S104-AC8: a form opened again after a failed save says so, with the text", () => {
    const html = drawForm(draft, { kind: "failed", signedOut: false });
    expect(html).toContain("Not saved. Try again.");
    expect(html).toContain(">Queues</textarea>");
  });
  it("S104-AC8: while a save is on its way the boxes take no typing, so no newer word can be lost", () => {
    expect(drawForm(draft, { kind: "sending" }).match(/<textarea[^>]*readOnly/gi)).toHaveLength(2);
    expect(drawForm(draft)).not.toMatch(/readOnly/i);
  });
});

describe("the rules", () => {
  const ok = "z".repeat(280);
  it("S104-AC2: an empty line or one over 280 characters is named, box by box", () => {
    expect(checkDraft({ why: "a", wrongIf: "b" })).toBe(NO_PROBLEMS);
    expect(checkDraft({ why: ok, wrongIf: ok })).toBe(NO_PROBLEMS);
    expect(checkDraft({ why: " \n\u200b ", wrongIf: ok })).toEqual({ why: W.empty, wrongIf: null, save: null });
    expect(checkDraft({ why: "a", wrongIf: `${ok}z` })).toEqual({ why: null, wrongIf: W.long, save: null });
  });
  it("S104-AC3: the length is judged as the server judges it: after cleaning, by whole characters", () => {
    expect(cleanLine("  a\n\tb\u202e  c\u0000 ")).toBe("a b c");
    expect(checkDraft({ why: `  ${ok}\n`, wrongIf: "\u{1F34B}".repeat(280) })).toBe(NO_PROBLEMS);
    expect(checkDraft({ why: "\u{1F34B}".repeat(281), wrongIf: "a" }).why).toBe(W.long);
  });
  it("S104-AC8: every answer that stored nothing has its line", () => {
    expect(problemsOf({ kind: "failed", signedOut: false }).save).toBe("Not saved. Try again.");
    expect(problemsOf({ kind: "failed", signedOut: true }).save).toBe("Not saved. Try again. You are signed out.");
    expect(problemsOf({ kind: "refused", code: "why_long" }).why).toBe(W.long);
    expect(problemsOf({ kind: "refused", code: "wrong_if_empty" }).wrongIf).toBe(W.empty);
    expect(problemsOf({ kind: "refused", code: "new_code" }).save).toBe(W.notSaved);
    expect(problemsOf({ kind: "sending" })).toBe(NO_PROBLEMS);
    expect(problemsOf(null)).toBe(NO_PROBLEMS);
  });
  it("S104-AC11: no price, mood, streak or count in any string", () => {
    const flat = JSON.stringify(W);
    expect(flat).not.toMatch(/\b(price|mood|cheap|streak|days? left|in a row|last chance|hurry|now)\b/i);
    expect(flat).not.toMatch(/\{n\}/);
  });
});
