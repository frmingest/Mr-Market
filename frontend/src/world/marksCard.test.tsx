// S112-AC13: what a real tower card adds and how many words it shows. It sits here, not beside the component, as it
// builds the card and its lines with the yard's own rules, which hud/ may not import.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { REASONS, type MarksLoad, type TowerMark } from "../api/marks";
import { TowerCard } from "../hud/TowerCard";
import { landWords } from "../places/holding-land/words";
import { knockCard } from "./knockLogic";
import { markText } from "./markLines";

const card = { id: "a", title: "A Company", walls: { head: "Granite walls, strong.", reason: "made up" }, size: { head: "A medium tower.", reason: "made up" }, cart: null };
const unknownReturns = (reason: (typeof REASONS)[number]): TowerMark["returns"] => ({ tier: "unknown", good_years: null, years: null, hurdle: null, reason, year_end: "2025-12-31" });
const bankReturns: TowerMark["returns"] = { ...unknownReturns("bank"), tier: "not_applicable" };

describe("the card with the marks' lines", () => {
  it("S112-AC13: a raven and an unknown record: its line, not known, its reason and the question, no more", () => {
    const load: MarksLoad = { kind: "ready", marks: { rules_version: "returns_record_v1", as_of: "2026-04-01", towers: [{ id: "a", report: { published_on: "2026-03-20", new: true }, returns: unknownReturns("tax_unclear") }] } };
    const html = renderToStaticMarkup(<TowerCard card={card} onClose={() => undefined} marks={markText(load, "a")} />);
    const added = html.slice(html.indexOf(">", html.indexOf('data-testid="tower-card-marks"')) + 1, html.indexOf('<div class="tower-card-buttons"'));
    const shown = added.replace(/<details[\s\S]*?(<summary>[^<]*<\/summary>)[\s\S]*?<\/details>/, "$1");
    const lines = shown.split(/<[^>]+>/).map((l) => l.replace(/\u00a0/g, " ").trim()).filter((l) => /[A-Za-z]/.test(l));
    expect(lines).toEqual(["New yearly report, published 20 Mar 2026", "Returns record: not known", "A year&#x27;s tax is unclear, and could decide it.", "How is this counted?"]);
  });

  /** The words he reads on a real card with everything closed. A number is not a word; the server's own two reasons are data. */
  const shownWords = (onCart: boolean, returns: TowerMark["returns"]) => {
    const real = knockCard({ id: "a", name: "Pip's Lemonade", size: { value: "medium", reason: "" }, wall: { value: "basalt", reason: "" } }, onCart);
    const load: MarksLoad = { kind: "ready", marks: { rules_version: "returns_record_v1", as_of: "2026-04-01", towers: [{ id: "a", report: { published_on: "2026-03-20", new: true }, returns }] } };
    const html = renderToStaticMarkup(<TowerCard card={{ ...real, walls: { ...real.walls, reason: "" }, size: { ...real.size, reason: "" } }} onClose={() => undefined} marks={markText(load, "a")} extra={[{ label: landWords.goIn, onClick: () => undefined }]} />);
    const shown = html.replace(/<details[\s\S]*?<summary>([^<]*)<\/summary>[\s\S]*?<\/details>/g, " $1 ").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'");
    return shown.split(/\s+/).filter((w) => /[A-Za-z]/.test(w) && !/\d/.test(w));
  };
  const known: TowerMark["returns"] = { tier: "mixed", good_years: 4, years: 5, hurdle: "0.10", reason: null, year_end: "2025-12-31" };
  const every = [known, ...REASONS.filter((r) => r !== "bank" && r !== "fund").map(unknownReturns), bankReturns];

  it("S112-AC13: a real card with its title, size, wall and every line shows 35 words or fewer", () => {
    for (const r of every) {
      const w = shownWords(false, r);
      expect(w.join(" ")).toContain("Basalt walls, the strongest. A medium tower.");
      expect(w.length, w.join(" ")).toBeLessThanOrEqual(35);
    }
  });
  it("S112-AC13: the one exception, Mr Market's tower of the day, shows 43 or fewer (spec log 4)", () => {
    const w = shownWords(true, known);
    expect(w.join(" ")).toContain("Mr Market shouts its price at his cart.");
    for (const mark of every) {
      const all = shownWords(true, mark);
      expect(all.length, all.join(" ")).toBeLessThanOrEqual(43);
    }
  });
});
