// S323-AC5, AC6, AC8, AC12: the button on the card and in the Plain view, and the panel, as drawn.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { businessWords as W } from "../data/words/business";
import { TownPlain } from "../plain/TownPlain";
import { BusinessPanel } from "./BusinessPanel";
import type { BusinessButtonView, BusinessPanelView } from "./businessView";
import { TowerCard } from "./TowerCard";

const none = () => undefined;
const line = (label: string): BusinessButtonView => ({ label, spoken: `${label}, change business`, press: none });
const card = { id: "a", title: "Pip's Lemonade", walls: { head: "Granite walls, strong.", reason: "made up" }, size: { head: "A medium tower.", reason: "made up" }, cart: null };
const panel = (over: Partial<BusinessPanelView> = {}): BusinessPanelView => ({ title: "Pip's Lemonade: business", current: "Energy", source: "your pick, 27 Dec 2026", takeBack: W.useLookedUp, sending: false, problem: null, pick: none, close: none, ...over });
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").split(/\s+/).filter((w) => /[A-Za-z]/.test(w) && !/\d/.test(w));
const town = (names: string[]) => ({ rows: names.map((name) => ({ id: name, name, text: `${name}: medium, granite`, why: null })), line: null, whysLine: null, showEmpty: false });

describe("the business button and panel", () => {
  it("S323-AC6: the card gains one button under the name, and the practice town's gains none", () => {
    const html = renderToStaticMarkup(<TowerCard card={card} onClose={none} business={line("Consumer Staples")} />);
    expect(html.match(/change business/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Consumer Staples, change business">Consumer Staples</button>');
    expect(html.indexOf("change business")).toBeGreaterThan(html.indexOf("</h2>"));
    expect(html.indexOf("change business")).toBeLessThan(html.indexOf("tower-card-walls"));
    expect(renderToStaticMarkup(<TowerCard card={card} onClose={none} />)).not.toContain("business");
  });
  it("S323-AC12, S302-AC14: the Plain view has the button for each company, each named for its company", () => {
    const html = renderToStaticMarkup(<TownPlain town={town(["One", "Two"])} emptyLine={null} businessOf={() => line("Energy")} />);
    expect(html).toContain('aria-label="Energy, change business: One"');
    expect(html).toContain('aria-label="Energy, change business: Two"');
    expect(renderToStaticMarkup(<TownPlain town={town(["One"])} emptyLine={null} businessOf={() => null} />)).not.toContain("<button");
  });
  it("S323-AC8: no verdict: the Plain view neither sorts, groups nor counts by business", () => {
    const of = (id: string) => line(id === "B" ? "Energy" : "Utilities");
    const html = renderToStaticMarkup(<TownPlain town={town(["C", "B", "A"])} emptyLine={null} businessOf={of} />);
    expect([...html.matchAll(/<li>([ABC]):/g)].map((m) => m[1])).toEqual(["C", "B", "A"]);
    expect(html).not.toMatch(/<h\d|Utilities \(|\d+ Utilities/);
  });
  it("S323-AC12: the panel is a named dialog with the twelve, the one shown pressed, and who said it", () => {
    const html = renderToStaticMarkup(<BusinessPanel view={panel()} />);
    expect(html).toContain('role="dialog" tabindex="-1" aria-labelledby="business-panel-title"');
    for (const name of W.names) expect(html).toContain(`>${name}</button>`);
    expect(html.match(/aria-pressed="true"[^>]*>Energy</g)).toHaveLength(1);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain("your pick, 27 Dec 2026");
    expect(html).toContain(W.useLookedUp);
  });
  it("S323-AC5: with no pick there is nothing to take back; a failed save says so", () => {
    expect(renderToStaticMarkup(<BusinessPanel view={panel({ takeBack: null })} />)).not.toContain(W.useLookedUp);
    expect(renderToStaticMarkup(<BusinessPanel view={panel({ problem: W.notSaved })} />)).toContain("Not saved. Try again.");
  });
  it("S323-AC5: with nothing looked up the same press reads Clear my pick", () => {
    const html = renderToStaticMarkup(<BusinessPanel view={panel({ takeBack: W.clearPick })} />);
    expect(html).toContain(">Clear my pick</button>");
    expect(html).not.toContain(W.useLookedUp);
  });
  it("S323-AC12: the panel reads in 35 words or fewer at its fullest", () => {
    const w = words(renderToStaticMarkup(<BusinessPanel view={panel({ problem: W.notSaved, source: "Yahoo Finance, 27 Dec 2026", takeBack: null })} />));
    expect(w.length, w.join(" ")).toBeLessThanOrEqual(35);
    const picked = words(renderToStaticMarkup(<BusinessPanel view={panel()} />));
    expect(picked.length, picked.join(" ")).toBeLessThanOrEqual(35);
  });
});
