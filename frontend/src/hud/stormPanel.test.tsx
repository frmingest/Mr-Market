// S111-AC2, AC7, AC8, AC9, AC11: the storm panel drawn to text; the browser test rings and presses.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { stormWords as W } from "../data/words/storm";
import { StormPanel, type StormView } from "./StormPanel";

const row = (i: number) => ({ id: `t${i}`, name: `Company${i}`, price: "80.00 to 52.00 COIN" });
const full: StormView = {
  fall: "0.35",
  groups: (["strong", "middling", "weak", "unknown", "none"] as const).map((id, i) => ({ id, label: W.groups[id], rows: [row(i)] })),
  town: null,
  noPrices: false,
  practice: true,
};
const before: StormView = { fall: null, groups: [], town: null, noPrices: false, practice: false };
const draw = (view: StormView) => renderToStaticMarkup(<StormPanel view={view} onFall={() => undefined} onClose={() => undefined} />);
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
/** What shows with the groups closed: the lists are inside closed `details`, and numbers are not words. */
const fixedWords = (html: string) =>
  html
    .replace(/<ul[\s\S]*?<\/ul>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w) && !/^\d+$/.test(w));

describe("the storm panel", () => {
  it("S111-AC2: first it asks, with three falls and none chosen", () => {
    const html = draw(before);
    expect(html).toContain("A rehearsal. How far do prices fall?");
    expect(buttons(html)).toEqual(["20%", "35%", "50%", "End the storm"]);
    expect(html).not.toContain('aria-pressed="true"');
    expect(html).not.toContain("<details");
  });
  it('S111-AC2: then the heading says "Prices fell 35%. No wall moved."', () => {
    const html = draw(full);
    expect(html).toMatch(/<h2[^>]*><span role="status">Prices fell 35%\. No wall moved\.<\/span><\/h2>/);
    expect([...html.matchAll(/aria-pressed="true"[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual(["35%"]);
  });
  it('S111-AC6: "End the storm" always shows, and every storm says he need do nothing', () => {
    for (const view of [before, full, { ...full, noPrices: true, practice: false }, { ...full, groups: [], town: "No towers yet" }]) expect(buttons(draw(view)).at(-1)).toBe("End the storm");
    expect(draw(full)).toContain("You don&#x27;t have to do anything.");
  });
  it("S111-AC4: each group shows its number and opens to the names; all start closed", () => {
    const html = draw(full);
    expect(html.match(/<details/g)).toHaveLength(5);
    expect(html).not.toContain("<details open");
    expect(html).toMatch(/<summary><span>Strong walls<\/span> <span class="storm-count">1<\/span><\/summary>/);
    expect(html).toContain("Company0");
    expect(html).toContain("80.00 to 52.00 COIN");
  });
  it("S111-AC8: one line says real storms are uneven", () => {
    expect(draw(full).match(/Real storms are uneven\./g)).toHaveLength(1);
  });
  it('S111-AC9: "No prices came" in place of any price, and "No towers yet"', () => {
    const none = draw({ ...full, noPrices: true, practice: false, groups: full.groups.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r, price: null })) })) });
    expect(none).toContain("No prices came");
    expect(none).not.toMatch(/COIN/);
    expect(draw(full)).not.toContain("No prices came");
    expect(draw({ ...full, groups: [], town: "No towers yet" })).toContain("No towers yet");
  });
  it("S111-AC11: 35 fixed words or fewer with the groups closed, 12 or fewer a line", () => {
    for (const view of [before, full, { ...full, noPrices: true, practice: false }, { ...full, groups: [], town: W.noTowers, noPrices: true, practice: false }]) expect(fixedWords(draw(view)).length, fixedWords(draw(view)).join(" ")).toBeLessThanOrEqual(35);
    const lines = JSON.stringify(W).match(/"(?:[^"\\]|\\.)*"/g)!;
    for (const l of lines) expect(l.split(/\s+/).length, l).toBeLessThanOrEqual(12);
  });
  it('S111-AC7: made-up prices say "Practice" inside the panel, real ones do not', () => {
    expect(draw(full)).toContain('data-testid="practice-badge"');
    expect(draw({ ...full, practice: false })).not.toContain("practice-badge");
  });
  it("S111-AC11: a modal dialog named Storm bell", () => {
    expect(draw(before)).toMatch(/<dialog[^>]*aria-label="Storm bell"/);
  });
  it("S111-AC7: no total, rank, worth or colour of good and bad is in its words or its style", async () => {
    expect(JSON.stringify(W)).not.toMatch(/total|worth|lose|loss|gain|most|worst|best|safe|danger|warning|score/i);
    const css = (await import("node:fs")).readFileSync(new URL("./storm.css", import.meta.url), "utf8");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|\b(red|green|crimson|lime)\b|rgb/i);
  });
});
