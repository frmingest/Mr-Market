// S112-AC2, AC6, AC11: the lines as the card and the Plain view draw them.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TownPlain } from "../plain/TownPlain";
import { MarkLines } from "./MarkLines";
import { TowerCard } from "./TowerCard";

const full = { raven: "New yearly report, published 20 Mar 2026", head: "Returns record (proxy): 4 of 5 years at 10% or better", reason: null, details: ["Rented assets may be left out."] };
const unknown = { raven: null, head: "Returns record: not known", reason: "No yearly report is read.", details: null };
const card = { id: "a", title: "A Company", walls: { head: "Granite walls, strong.", reason: "made up" }, size: { head: "A medium tower.", reason: "made up" }, cart: null };

describe("the marks' lines", () => {
  it("S112-AC6: two lines, and the rest closed behind its question", () => {
    const html = renderToStaticMarkup(<MarkLines text={full} />);
    expect(html.match(/<p/g)).toHaveLength(3); // two on show, one behind the question
    expect(html).toContain("<summary>How is this counted?</summary>");
    expect(html).not.toContain("<details open");
  });
  it("S112-AC6: an unknown has its reason under it and no question to open", () => {
    const html = renderToStaticMarkup(<MarkLines text={unknown} />);
    expect(html).toContain("No yearly report is read.");
    expect(html).not.toContain("<details");
  });
  it("S112-AC11: the card reads them after the wall's line, and has none without them", () => {
    const html = renderToStaticMarkup(<TowerCard card={card} onClose={() => undefined} marks={full} />);
    expect(html.indexOf("tower-card-walls")).toBeGreaterThan(-1);
    expect(html.indexOf("New yearly report")).toBeGreaterThan(html.indexOf("Granite walls"));
    expect(html.indexOf("Returns record")).toBeGreaterThan(html.indexOf("New yearly report"));
    expect(renderToStaticMarkup(<TowerCard card={card} onClose={() => undefined} />)).not.toContain("tower-card-marks");
  });
  it("S112-AC11: a tower's card with every line stays at 35 words or fewer, its question closed", () => {
    const html = renderToStaticMarkup(<TowerCard card={{ ...card, title: "", walls: { head: card.walls.head, reason: "" }, size: { head: card.size.head, reason: "" } }} onClose={() => undefined} marks={full} extra={[{ label: "Go in", onClick: () => undefined }]} />);
    const shown = html.replace(/<details[\s\S]*?<summary>([^<]*)<\/summary>[\s\S]*?<\/details>/g, " $1 ").replace(/<[^>]+>/g, " ");
    // Numbers and the day's own figures are not words, as the storm panel counts them.
    const words = shown.split(/\s+/).filter((w) => /[A-Za-z]/.test(w) && !/\d/.test(w));
    expect(words.length, words.join(" ")).toBeLessThanOrEqual(35);
  });
  it("S112-AC2, S112-AC6: the Plain view prints them under each tower, its question named for that tower, with no new list item", () => {
    const town = { rows: [{ id: "a", name: "A Company", text: "A Company: medium, granite", why: null }], line: null, whysLine: null, showEmpty: false };
    const html = renderToStaticMarkup(<TownPlain town={town} emptyLine={null} marks={{ line: null, of: () => full }} />);
    expect(html).toContain("New yearly report, published 20 Mar 2026");
    expect(html).toContain('aria-label="How is this counted? A Company"');
    expect(html.match(/<li/g)).toHaveLength(1);
  });
  it("S112-AC9: the Plain view says once that the reports did not answer", () => {
    const town = { rows: [{ id: "a", name: "A", text: "A", why: null }], line: null, whysLine: null, showEmpty: false };
    const html = renderToStaticMarkup(<TownPlain town={town} emptyLine={null} marks={{ line: "The reports did not answer", of: () => null }} />);
    expect(html.match(/The reports did not answer/g)).toHaveLength(1);
  });
});
