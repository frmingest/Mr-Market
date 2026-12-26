// S103-AC5, AC6, AC10, AC12: what the land's card, slate and Plain page draw from the lines they are handed.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { WorldState } from "../../api/world";
import { CartSlate } from "../../hud/CartSlate";
import { StoneCard } from "../../hud/StoneCard";
import { landPage, stoneCard } from "./landLogic";
import { slateFor, weighLines } from "../../plain/cartLines";
import { PlainPage } from "../../plain/PlainPage";

const sample: WorldState = JSON.parse(readFileSync(new URL("../../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
const by = (id: string) => sample.towers.find((t) => t.id === id)!;
const nothing = () => {};
const town = { rows: sample.towers.map((t) => ({ id: t.id, name: t.name, text: t.name, why: null })), line: null, whysLine: null, showEmpty: false };

describe("S103 what a land's words are drawn as", () => {
  it("S103-AC5: the stone's card shows walls, place, reason and date; an unknown wall and a fund have no place or date", () => {
    const draw = (id: string) => renderToStaticMarkup(<StoneCard card={{ title: "Wall stone", ...stoneCard(by(id)) }} onClose={nothing} />);
    const pip = draw("pip");
    for (const s of ["Wall stone", "Granite walls, strong.", "Second strongest of five wall kinds.", `Figures dated ${by("pip").wall.as_of}`, "Walk on"]) expect(pip).toContain(s);
    for (const id of ["ambc", "hgrl"]) {
      expect(draw(id), id).not.toContain("of five wall kinds");
      expect(draw(id), id).not.toContain("Figures dated");
    }
    expect(draw("ambc")).toContain("Walls: unknown.");
    expect(draw("hgrl")).toContain("No walls to judge.");
  });

  it("S103-AC6: his slate says the shout, names the key on a desktop only, and holds the worth lines back", () => {
    const t = by("pip");
    const slate = slateFor("cheery", t);
    const keyed = renderToStaticMarkup(<CartSlate slate={slate} keyed />);
    expect(keyed).toContain("Weigh it (K)");
    expect(keyed).toContain(slate!.line);
    expect(keyed).not.toContain("weigh-panel");
    expect(renderToStaticMarkup(<CartSlate slate={slate} />)).not.toContain("(K)");
  });

  it("S103-AC10: on a land the page lists that company alone, with no worth line before Weigh it", () => {
    for (const t of sample.towers) {
      const land = landPage(t);
      const html = renderToStaticMarkup(<PlainPage town={town} land={land} onLand={nothing} onBack={nothing} />);
      expect(html, t.id).toContain("land-plain");
      expect(html, t.id).not.toContain("town-plain");
      expect(html.match(/<li[ >]/g), t.id).toHaveLength(land.rows.length);
      for (const s of ["Weigh it", "Back to all towers", 'aria-expanded="false"']) expect(html, t.id).toContain(s);
      expect(html, t.id).not.toContain("land-plain-weighed");
      expect(land.weighed, t.id).toEqual(weighLines(t));
    }
  });

  it("S103-AC6: the list never says which land has a new price or mood: every way in reads the same", () => {
    const ways = renderToStaticMarkup(<PlainPage town={town} onLand={nothing} />).match(/<button[^>]*data-land.*?<\/button>/g)!;
    ways.forEach((w, i) => {
      const { id, name } = town.rows[i]!;
      const label = renderToStaticMarkup(<i title={name} />).slice(10, -6);
      expect(w).toBe(`<button type="button" class="plain-its-land" data-land="${id}" aria-label="Its land: ${label}">Its land</button>`);
    });
  });

  it("S103-AC10, S103-AC12: every listed tower has Its land; closed, none has", () => {
    const open = renderToStaticMarkup(<PlainPage town={town} onLand={nothing} />);
    expect(open.match(/data-land=/g)).toHaveLength(sample.towers.length);
    expect(open).toContain('aria-label="Its land: Pip&#x27;s Lemonade"');
    expect(renderToStaticMarkup(<PlainPage town={town} />)).not.toContain("Its land");
  });
});
