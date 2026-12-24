// S103 plan decisions 9 to 11: the nearest spot, each spot's plate, the stone card's lines and the Plain view's rows.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { WorldState } from "../../api/world";
import { landPlan, landSpots, type LandSpot } from "../../places/holding-land/plan";
import { towerLayout } from "../towerLayout";
import { landPlain, nearestSpot, spotPlate, stoneCard, type LandTower } from "./landLogic";

const sample: WorldState = JSON.parse(
  readFileSync(new URL("../../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"),
)["/world"];

/** Each wall word's card head and place, as the spec words them. */
const LADDER = [
  ["basalt", "Basalt walls, the strongest.", "Strongest of five wall kinds."],
  ["granite", "Granite walls, strong.", "Second strongest of five wall kinds."],
  ["brick", "Brick walls, middling.", "Middle of five wall kinds."],
  ["timber", "Timber walls, weak.", "Second weakest of five wall kinds."],
  ["rotted", "Rotted walls, the weakest.", "Weakest of five wall kinds."],
] as const;

const tower = (wall: LandTower["wall"], name = "Pip's Lemonade"): LandTower => ({
  id: "pip",
  name,
  size: { value: "tiny", reason: "share of the priced total is 0.75% (tiny: under 3%)" },
  wall,
});

const spots = landSpots(1.6 * landPlan.keep.scale);
/** A point `d` metres south of a spot's ground. */
const south = (s: LandSpot, d: number) => ({ x: s.x, z: s.z + s.d / 2 + d });

describe("landLogic: spots", () => {
  it("S103-AC15: the nearest spot is the one within 2 m, none just out of reach", () => {
    expect(spots.map((s) => s.id)).toEqual(["door", "stone", "cart", "gate"]);
    for (const s of spots) {
      // The gate stands on the south edge: come at it from the north.
      const from = (d: number) => (s.id === "gate" ? { x: s.x, z: s.z - s.d / 2 - d } : south(s, d));
      expect(nearestSpot(from(0.5), spots), s.id).toBe(s.id);
      expect(nearestSpot(from(2), spots), s.id).toBe(s.id);
      expect(nearestSpot(from(2.01), spots), s.id).toBeNull();
      expect(nearestSpot({ x: s.x, z: s.z }, spots), s.id).toBe(s.id);
    }
  });

  it("S103-AC15: a corner is measured to the ground's edge, not its centre", () => {
    const s = spots[1]!;
    const corner = (d: number) => ({ x: s.x - s.w / 2 - d * 0.6, z: s.z + s.d / 2 + d * 0.8 });
    expect(nearestSpot(corner(1.99), spots)).toBe("stone");
    expect(nearestSpot(corner(2.01), spots)).toBeNull();
  });

  it("S103-AC15: the closer of two wins, and a tie goes to the first listed", () => {
    const at = (id: LandSpot["id"], x: number): LandSpot => ({ id, x, z: 0, w: 1, d: 1 });
    expect(nearestSpot({ x: 0, z: 0 }, [at("stone", -2), at("cart", 2)])).toBe("stone");
    expect(nearestSpot({ x: 0, z: 0 }, [at("cart", 2), at("stone", -2)])).toBe("cart");
    expect(nearestSpot({ x: 0.1, z: 0 }, [at("stone", -2), at("cart", 2)])).toBe("cart");
  });

  it("S103-AC15: no spot at arrival, without a place, or without spots", () => {
    expect(nearestSpot(landPlan.spawn, spots)).toBeNull();
    expect(nearestSpot(null, spots)).toBeNull();
    expect(nearestSpot({ x: Number.NaN, z: 0 }, spots)).toBeNull();
    expect(nearestSpot({ x: 0, z: Number.POSITIVE_INFINITY }, spots)).toBeNull();
    expect(nearestSpot({ x: 0, z: 0 }, [])).toBeNull();
  });

  it("S103-AC15: a keep of unknown size is the fog tower's footprint, scaled, with the same reach", () => {
    const [placed] = towerLayout([{ id: "x", size: { value: null }, wall: { value: null } }]).placed;
    const side = placed!.side * landPlan.keep.scale;
    expect(side).toBeCloseTo(2.7);
    const fog = landSpots(side);
    const edge = landPlan.keep.z + side / 2;
    expect(nearestSpot({ x: 0, z: edge + 1.99 }, fog)).toBe("door");
    expect(nearestSpot({ x: 0, z: edge + 2.01 }, fog)).toBeNull();
  });

  it("S103-AC15: each plate names its spot and act, with K on a desktop only", () => {
    const plates = (phone: boolean) => spots.map((s) => spotPlate(s.id, phone, "Pip's Lemonade"));
    expect(plates(false)).toEqual([
      { spot: "door", name: "Pip's Lemonade", act: "Knock (K)" },
      { spot: "stone", name: "Wall stone", act: "Read it (K)" },
      { spot: "cart", name: "Mr Market", act: "Weigh it (K)" },
      { spot: "gate", name: "Gate", act: "Go out (K)" },
    ]);
    expect(plates(true).map((p) => p.act)).toEqual(["Knock", "Read it", "Weigh it", "Go out"]);
    expect(spotPlate("door", true, "").name).toBe("unknown");
    expect(spotPlate("door", true, undefined).name).toBe("unknown");
  });
});

describe("landLogic: the stone card", () => {
  it("S103-AC5: card lines for each wall", () => {
    for (const [word, walls, place] of LADDER) {
      const card = stoneCard(tower({ value: word, reason: "why", as_of: "2026-11-20", source: "a report" }));
      expect(card).toEqual({ walls, place, reason: "why", dated: "Figures dated 2026-11-20" });
    }
  });

  it("S103-AC5: a missing reason or date reads not known", () => {
    for (const gone of [undefined, null, "", "   "]) {
      expect(stoneCard(tower({ value: "brick", reason: gone, as_of: gone }))).toEqual({
        walls: "Brick walls, middling.",
        place: "Middle of five wall kinds.",
        reason: "not known",
        dated: "Figures dated not known",
      });
    }
  });

  it("S103-AC5: an unsurveyed, null or unrecognised wall has its reason and no place or date", () => {
    for (const value of ["unsurveyed", null, "", "marble", "Basalt", "__proto__", "toString"]) {
      const card = stoneCard(tower({ value, reason: "net debt not stored", as_of: "2026-11-20" }));
      expect(card, String(value)).toEqual({ walls: "Walls: unknown.", place: null, reason: "net debt not stored", dated: null });
    }
    expect(stoneCard(tower({ value: null })).reason).toBe("not known");
  });

  it("S103-AC5: a fund has no walls to judge, its reason, and no place or date", () => {
    const card = stoneCard(tower({ value: "not_applicable", reason: "fund: no balance sheet of its own", as_of: "2026-11-20" }));
    expect(card).toEqual({ walls: "No walls to judge.", place: null, reason: "fund: no balance sheet of its own", dated: null });
    expect(stoneCard(tower({ value: "not_applicable" })).reason).toBe("not known");
  });

  it("S103-AC5: every sample tower's card carries its wall's reason and date, never the source", () => {
    expect(sample.towers).toHaveLength(30);
    for (const t of sample.towers) {
      const card = stoneCard(t);
      expect(card.reason, t.id).toBe(t.wall.reason);
      const step = LADDER.find(([w]) => w === t.wall.value);
      expect(card.place, t.id).toBe(step ? step[2] : null);
      expect(card.dated, t.id).toBe(step ? `Figures dated ${t.wall.as_of}` : null);
      if (t.wall.source) expect(JSON.stringify(card)).not.toContain(t.wall.source);
    }
  });
});

describe("landLogic: the Plain view", () => {
  it("S103-AC10: the rows, in the spec's order", () => {
    const t = tower({ value: "granite", reason: "why", as_of: "2026-11-20", source: "a report" });
    expect(landPlain(t)).toEqual({
      name: "Pip's Lemonade",
      rows: [
        { id: "walls", text: "Granite walls, strong." },
        { id: "place", text: "Second strongest of five wall kinds." },
        { id: "wallReason", text: "why" },
        { id: "source", text: "Source: a report" },
        { id: "dated", text: "Figures dated 2026-11-20" },
        { id: "size", text: "A tiny tower." },
        { id: "sizeReason", text: "share of the priced total is 0.75% (tiny: under 3%)" },
      ],
      weigh: "Weigh it",
      back: "Back to all towers",
    });
  });

  it("S103-AC10: unknown walls have no place or date row, and missing facts read not known", () => {
    const plain = landPlain({ id: "x", size: { value: null }, wall: { value: "marble", as_of: "2026-11-20", source: "  " } });
    expect(plain.name).toBe("unknown");
    expect(plain.rows).toEqual([
      { id: "walls", text: "Walls: unknown." },
      { id: "wallReason", text: "not known" },
      { id: "source", text: "Source: not known" },
      { id: "size", text: "Size: unknown." },
      { id: "sizeReason", text: "not known" },
    ]);
  });

  it("S103-AC10: a name, reason or source with $& stays as written", () => {
    const plain = landPlain(tower({ value: "brick", reason: "$&", as_of: "$'", source: "$&" }, "A $& Co"));
    expect(plain.name).toBe("A $& Co");
    expect(plain.rows.map((r) => r.text)).toEqual(expect.arrayContaining(["$&", "Source: $&", "Figures dated $'"]));
  });

  it("S103-AC10: each sample tower's rows hold the card's words", () => {
    for (const t of sample.towers) {
      const card = stoneCard(t);
      const plain = landPlain(t);
      const texts = plain.rows.map((r) => r.text);
      expect(plain.name, t.id).toBe(t.name);
      for (const line of [card.walls, card.place, card.reason, card.dated]) if (line !== null) expect(texts, t.id).toContain(line);
      expect(texts, t.id).toContain(`Source: ${t.wall.source ?? "not known"}`);
      expect(texts, t.id).toContain(t.size.reason);
    }
  });

  it("S103-AC10: no price before Weigh it", () => {
    // Reasons may say a price is missing or old, never an amount, a worth guess or a mood.
    const priceOrMood = /worth|guess|gloomy|glum|cheery|giddy|masked|asleep|\broom\b|too dear|a piece/i;
    for (const t of sample.towers) {
      const text = JSON.stringify(landPlain(t));
      expect(text, t.id).not.toMatch(priceOrMood);
      if (t.price.currency) expect(text, t.id).not.toContain(t.price.currency);
    }
  });

  it("S103-AC6: no price, worth guess or mood word in any plate, card or row before Weigh it", () => {
    const priceOrMood = /worth|guess|gloomy|glum|cheery|giddy|masked|asleep|\broom\b|too dear|a piece/i;
    for (const t of sample.towers) {
      const lines = [...spots.map((s) => spotPlate(s.id, false, t.name)), stoneCard(t)];
      const text = JSON.stringify(lines);
      expect(text, t.id).not.toMatch(priceOrMood);
      if (t.price.currency) expect(text, t.id).not.toContain(t.price.currency);
    }
  });

  it("S103-AC6: a tower's price, worth and mood reach no plate, card or row, whatever they are", () => {
    const base = sample.towers.find((t) => t.price.currency !== null)!;
    const marked = structuredClone(base);
    const mark = (o: object): void => {
      for (const [k, v] of Object.entries(o)) {
        if (v !== null && typeof v === "object") mark(v);
        else (o as Record<string, unknown>)[k] = "MARKER-7";
      }
    };
    for (const [k, v] of Object.entries(marked)) if (!["id", "name", "size", "wall"].includes(k) && v !== null && typeof v === "object") mark(v);
    expect(JSON.stringify(marked.price)).toContain("MARKER-7");
    const text = JSON.stringify([...spots.map((s) => spotPlate(s.id, false, marked.name)), stoneCard(marked), landPlain(marked)]);
    expect(text).not.toContain("MARKER-7");
  });
});
