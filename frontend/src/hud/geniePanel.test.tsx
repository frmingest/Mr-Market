// The Genie's panel (S408-T7), drawn to text; the browser test (T8) presses it. Made-up companies only.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Company, Genie, Reading } from "../api/genie";
import { genieWords as W } from "../data/words/genie";
import { GenieFigure } from "./GenieFigure";
import { GeniePanel, GenieView } from "./GeniePanel";
import type { GenieState } from "./geniePanelLogic";
import { UploadHoldings } from "./UploadHoldings";

const company = (name: string, over: Partial<Company> = {}): Company => ({ id: name, name, state: "can", reason: null, year: 2025, reading_on: null, ...over });
const genie = (companies: Company[], over: Partial<Genie> = {}): Genie => ({ on: true, helper: "ready", companies, ...over });
const facts = [{ number: 1, text: "Cash, year to 2025-12-31: 5 million SEK", known: true }, { number: 2, text: "Borrowings, year to 2025-12-31: not found", known: false }];
const reading: Reading = {
  made_on: "2026-12-27",
  model: "qwen3:14b",
  current: true,
  older: false,
  left_out: 0,
  parts: { strong: [{ text: "Cash is on hand.", facts: [1] }], weak: [{ text: "Debt is unclear.", facts: [1] }], missing: [{ text: "No borrowings figure.", facts: [2] }], ask_next: [] },
  facts,
};
const noop = () => undefined;
const actions = { go: noop, back: noop, open: noop, wish: noop };
const state = (over: Partial<GenieState> = {}): GenieState => ({ list: genie([company("Pip's Lemonade")]), step: "home", book: null, notice: "", sending: false, stale: false, resulted: false, signedOut: false, ...over });
const plain = (html: string) => html.replace(/\u00a0/g, " ").replace(/&#x27;/g, "'");
const draw = (over: Partial<GenieState> = {}) => plain(renderToStaticMarkup(<GenieView state={state(over)} actions={actions} />));
const book = (over: Partial<Reading> = {}, more: Partial<GenieState> = {}) =>
  draw({ step: "reading", book: { id: "a", name: "Pip's Lemonade", reading: { ...reading, ...over } }, list: genie([company("a", { state: "current", reading_on: "2026-12-27" })]), ...more });
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, ""));

describe("the lamp in the Menu", () => {
  it("S408-AC1: the open Menu holds Rub the lamp; hidden, as in the sample town and on a land, it holds nothing", () => {
    expect(renderToStaticMarkup(<UploadHoldings show initiallyOpen />)).toContain(">Rub the lamp</button>");
    expect(renderToStaticMarkup(<UploadHoldings show={false} initiallyOpen />)).toBe("");
  });
  it("S408-AC14: the panel is a dialog that can take focus, and is loaded only when asked for", () => {
    const html = renderToStaticMarkup(<GeniePanel onClose={noop} />);
    expect(html).toMatch(/<dialog[^>]*role="dialog"[^>]*tabindex="-1"[^>]*data-testid="genie-panel"/i);
    expect(html).toContain('role="status"');
    expect(readFileSync(new URL("./UploadHoldings.tsx", import.meta.url), "utf8")).toMatch(/lazy[^(]*\(\(\) => import\("\.\/GeniePanel"\)/);
  });
});

describe("the lamp", () => {
  it("S408-AC1: the helper's state and the three wishes", () => {
    const html = draw();
    expect(html).toContain("Awake");
    expect(buttons(html)).toEqual(["Walk on", "Study one company", "Awaken the towers", "What you told me"]);
    expect(html).toContain('data-testid="genie-figure"');
  });
  it("S408-AC1: no company held says so", () => {
    expect(draw({ list: genie([]) })).toContain("Upload holdings first");
    expect(draw({ list: genie([]), step: "study" })).toContain("Upload holdings first");
    expect(draw({ list: genie([]), step: "told" })).toContain("Upload holdings first");
  });
  it("S408-AC11: a cold lamp says so, and What you told me still opens", () => {
    const html = draw({ list: genie([company("a", { reading_on: "2026-12-20" })], { on: false }) });
    expect(html).toContain("The lamp is cold. No helper is set up.");
    expect(html).toMatch(/aria-disabled="true"[^>]*>(<[^>]*>)*Awaken the towers/);
    const told = draw({ step: "told", list: genie([company("a", { reading_on: "2026-12-20" })], { on: false }) });
    expect(buttons(told)).toEqual(["Back", "Walk on", "Open"]);
  });
  it("S408-AC9: the sleeping computer's line shows over a waiting wish", () => {
    expect(draw({ step: "study", list: genie([company("a", { state: "asked" })], { helper: "asleep" }) })).toContain("Your computer is asleep. The wish waits.");
  });
  it("S408-AC14: the picture is drawn for a reader's eye only and names no colour of its own", () => {
    const html = renderToStaticMarkup(<GenieFigure mood="awake" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/#[0-9a-f]{3,8}|<image|url\(http|blue/i);
    expect(renderToStaticMarkup(<GenieFigure mood="cold" />)).not.toContain("genie-smoke");
    const css = readFileSync(new URL("./genie.css", import.meta.url), "utf8");
    for (const rule of css.match(/[^{}]*\{[^{}]*animation:[^{}]*\}/g)!) expect(css.indexOf(rule)).toBeGreaterThan(css.indexOf("prefers-reduced-motion: no-preference"));
  });
});

describe("the list", () => {
  const list = genie([
    company("Can Co"),
    company("Fund Co", { state: "cannot", reason: "fund", year: null }),
    company("Current Co", { state: "current", reading_on: "2026-12-20" }),
    company("Failed Co", { state: "failed", reason: "cut_short", reading_on: "2026-12-01" }),
    company("<img src=x onerror=alert(1)>", { state: "cannot", reason: "not_oslo" }),
  ]);
  it("S408-AC2: a button only where one may press; a current one says so and opens; markup is text", () => {
    const html = draw({ step: "study", list });
    expect(html).toContain("A fund: no report");
    expect(html).toContain("Studied. Nothing new since 20 Dec 2026");
    expect(html).toContain('aria-label="Study: Can Co"');
    expect(html).toContain('aria-label="Open: Current Co"');
    expect(html).not.toContain('aria-label="Study: Current Co"');
    expect(html).not.toContain('aria-label="Study: Fund Co"');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<a ");
  });
  it("S408-AC10: the magic fizzled, why, the older reading stays and a press asks again", () => {
    const html = draw({ step: "study", list });
    expect(html).toContain(`The magic fizzled. ${W.reasons.cut_short}`);
    expect(html).toContain('aria-label="Study: Failed Co"');
    expect(html).toContain('aria-label="Open: Failed Co"');
  });
  it("S408-AC5: what you told me lists stored readings, or nothing yet", () => {
    const told = draw({ step: "told", list });
    expect(told).toContain("20 Dec 2026");
    expect(told).not.toContain("Can Co");
    expect(draw({ step: "told", list: genie([company("a")]) })).toContain("Nothing yet");
  });
});

describe("a reading", () => {
  it("S408-AC6: four parts, each line above its own figures, who wrote it, its model and day", () => {
    const html = book();
    expect([...html.matchAll(/<h3[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual(["Strong", "Weak", "Missing", "Ask next"]);
    expect(html).toMatch(/Cash is on hand\.[\s\S]*?Cash, year to 2025-12-31: 5 million SEK[\s\S]*?Debt is unclear\./);
    expect(html).toMatch(/Ask next<\/h3>(<[^>]*>)+Nothing said/);
    for (const t of ["Written by AI on your computer", "qwen3:14b", "27 Dec 2026", "He can be wrong: check the figures"]) expect(html).toContain(t);
    expect(html).not.toContain("From older figures");
    expect(html).not.toContain('aria-label="Study:');
  });
  it("S408-AC6: a figure that is not found does not look like a known one", () => {
    const html = book();
    expect(html).toMatch(/<li data-known="false">Borrowings, year to 2025-12-31: not found</);
    expect(html).toMatch(/<li data-known="true">Cash, year/);
    const css = readFileSync(new URL("./genie.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.genie-figures li\[data-known="false"\] \{[^}]*dashed/);
  });
  it("S408-AC6: an older one says so and may be asked again", () => {
    const html = book({ older: true, current: false }, { list: genie([company("a", { name: "Pip's Lemonade", reading_on: "2026-12-27" })]) });
    expect(html).toContain("From older figures");
    expect(html).toContain('aria-label="Study: Pip\'s Lemonade"');
  });
  it("S408-AC6: a past-18-months one says so, and has no button", () => {
    const html = book({ older: true, current: false }, { list: genie([company("a", { state: "cannot", reason: "too_old", year: 2023 })]) });
    expect(html).toContain("2023, too old");
    expect(html).not.toContain('aria-label="Study:');
  });
  it("S408-AC7: left-out lines are counted; no Strong or Weak line says nothing passed", () => {
    expect(book({ left_out: 3 })).toContain("Left out: 3");
    expect(book()).not.toContain("Left out");
    const none = book({ current: false, parts: { strong: [], weak: [], missing: [], ask_next: [] }, left_out: 5 }, { list: genie([company("a")]) });
    expect(none).toContain("Nothing he said passed the checks");
    expect(none.match(/Nothing said/g)).toHaveLength(4);
    expect(none).toContain('aria-label="Study:');
    expect(book()).not.toContain("passed the checks");
  });
  it("S408-AC6: a reading on its way, unread or gone", () => {
    const at = (r: "loading" | "failed" | "none") => draw({ step: "reading", book: { id: "a", name: "x", reading: r } });
    expect([at("loading").includes(W.opening), at("failed").includes(W.lost), at("none").includes(W.nothingYet)]).toEqual([true, true, true]);
  });
  it("S408-AC14: 35 fixed words or fewer in each step", () => {
    const count = (parts: string[]) => [...new Set(parts)].join(" ").replace(/\{\w+\}/g, "").split(/\s+/).filter(Boolean).length;
    const head = [W.name, W.walkOn];
    expect(count([...head, W.awake, W.wishes.one, W.wishes.all, W.wishes.told])).toBeLessThanOrEqual(35);
    expect(count([W.walkOn, W.cold, W.wishes.one, W.wishes.all, W.wishes.told, W.noHoldings])).toBeLessThanOrEqual(35);
    expect(count([W.walkOn, W.back, W.asleepWaiting, W.waitingFirst, W.study, W.open, W.current])).toBeLessThanOrEqual(35);
    // The fullest reading; the company's name is data.
    expect(count([W.walkOn, W.back, W.byAi, W.check, W.older, ...Object.values(W.parts), W.none, W.nonePassed, W.leftOut, W.study])).toBeLessThanOrEqual(35);
    // An older reading whose new wish failed: each reason in turn.
    for (const reason of Object.values(W.reasons))
      expect(count([W.walkOn, W.back, W.byAi, W.check, W.older, ...Object.values(W.parts), W.none, W.leftOut, W.study, W.fizzled, reason])).toBeLessThanOrEqual(35);
  });
});
