import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { WorldState } from "../api/world";
import { knockWords } from "../data/words/knock";
import { cartTower } from "./cartLogic";
import { knockCard, knockTarget, towerById } from "./knockLogic";
import { nearestTower } from "./nearestTower";
import { towerLayout } from "./towerLayout";
import { towerPlainLine } from "./townPlainLogic";

const sample: WorldState = JSON.parse(
  readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"),
)["/world"];

const tower = (size: string | null, wall: string | null, sr?: string | null, wr?: string | null, name = "Pip's Lemonade") => ({
  id: "pip",
  name,
  size: { value: size, reason: sr },
  wall: { value: wall, reason: wr },
});

describe("knockLogic", () => {
  it("S107-AC1: the target is the nearest tower within reach, ties to the answer's order, none out of reach", () => {
    const placed = towerLayout(sample.towers.slice(0, 1)).placed;
    const a = placed[0]!;
    expect(knockTarget({ x: a.x, z: a.z + a.side / 2 + 1 }, placed)?.id).toBe(a.id);
    expect(knockTarget({ x: a.x, z: a.z + a.side / 2 + 2.01 }, placed)).toBeNull();
    expect(knockTarget(null, placed)).toBeNull();
    expect(knockTarget({ x: a.x, z: a.z }, [])).toBeNull();
    const town = towerLayout(sample.towers).placed;
    const near = town[5]!;
    const spot = { x: near.x, z: near.z + near.side / 2 + 0.5 };
    expect(knockTarget(spot, town)).toBe(nearestTower(spot, town));
    expect(knockTarget(spot, town)).not.toBeNull();
    const twin = [
      { ...a, id: "first" },
      { ...a, id: "second" },
    ];
    expect(knockTarget({ x: a.x, z: a.z + a.side / 2 + 1 }, twin)?.id).toBe("first");
  });

  it("S107-AC2: the card has a walls line (word, meaning, reason) and a size line (word, reason)", () => {
    const c = knockCard(tower("small", "brick", "share of the priced total is 4.55%", "net debt is 1.8x EBITDA (brick: up to 2.5x)"), false);
    expect(c.title).toBe("Pip's Lemonade");
    expect(c.walls).toEqual({ head: "Brick walls, middling.", reason: "net debt is 1.8x EBITDA (brick: up to 2.5x)" });
    expect(c.size).toEqual({ head: "A small tower.", reason: "share of the priced total is 4.55%" });
    expect(c.cart).toBeNull();
    for (const w of ["basalt", "granite", "brick", "timber", "rotted"] as const) {
      expect(knockCard(tower("great", w, "r", "r"), false).walls.head).toBe(knockWords.walls[w]);
    }
    for (const s of ["great", "medium", "small", "tiny"] as const) {
      expect(knockCard(tower(s, "basalt", "r", "r"), false).size.head).toBe(knockWords.sizes[s]);
    }
  });

  it("S107-AC3: every unknown wall and size reads unknown with its reason, or not known", () => {
    const c = knockCard(tower("unknown", "unsurveyed", "no price stored", "net debt not stored"), false);
    expect(c.walls).toEqual({ head: "Walls: unknown.", reason: "net debt not stored" });
    expect(c.size).toEqual({ head: "Size: unknown.", reason: "no price stored" });
    for (const [s, w] of [[null, null], ["enormous", "marble"], ["", ""], ["__proto__", "toString"]] as const) {
      const u = knockCard(tower(s, w, null, ""), false);
      expect(u.walls).toEqual({ head: "Walls: unknown.", reason: "not known" });
      expect(u.size).toEqual({ head: "Size: unknown.", reason: "not known" });
    }
  });

  it("S107-AC3: a fund's not applicable wall reads No walls to judge, never a tier", () => {
    const c = knockCard(tower("medium", "not_applicable", "r", "a fund has no balance-sheet walls"), false);
    expect(c.walls.head).toBe("No walls to judge.");
    for (const tier of ["Basalt", "Granite", "Brick", "Timber", "Rotted"]) expect(c.walls.head).not.toContain(tier);
  });

  it("S107-AC3: a missing name reads unknown", () => {
    expect(knockCard(tower("tiny", "brick", "r", "r", ""), false).title).toBe("unknown");
  });

  it("S107-AC3: a stale price reaches the card as an unknown size with its reason", () => {
    const stale = sample.towers.find((t) => /older than/.test(t.size.reason ?? ""));
    expect(stale, "the sample town has a stale price").toBeDefined();
    const c = knockCard(stale!, false);
    expect(c.size.head).toBe("Size: unknown.");
    expect(c.size.reason).toBe(stale!.size.reason);
  });

  it("S107-AC5: only the cart's tower has the Mr Market line", () => {
    const onCart = cartTower(sample.towers, sample.as_of);
    expect(onCart).not.toBeNull();
    const cards = sample.towers.map((t) => knockCard(t, t.id === onCart!.id));
    expect(cards.filter((c) => c.cart !== null).map((c) => c.id)).toEqual([onCart!.id]);
    expect(cards.find((c) => c.id === onCart!.id)!.cart).toBe("Mr Market shouts its price at his cart.");
  });

  it("S107-AC5: no card's walls, size or reason lines hold a price amount, worth guess or mood word", () => {
    // Reasons may name a missing or old price ("no price stored"), never an amount, a worth guess or a mood.
    const priceOrMood = /worth|guess|gloomy|glum|cheery|giddy|masked|asleep|\broom\b|too dear|a piece/i;
    for (const t of sample.towers) {
      const c = knockCard(t, false);
      for (const s of [c.title, c.walls.head, c.walls.reason, c.size.head, c.size.reason]) expect(s, s).not.toMatch(priceOrMood);
      // A price is only ever shown with its currency (the slate's "{price}"); no card line carries one.
      if (t.price.currency) expect(JSON.stringify(c)).not.toContain(t.price.currency);
    }
  });

  it("S107-AC8: for all 30 sample towers the card's name, words and reasons appear in its Plain view line", () => {
    expect(sample.towers).toHaveLength(30);
    for (const t of sample.towers) {
      const line = towerPlainLine(t);
      const c = knockCard(t, false);
      expect(line.startsWith(`${c.title}.`), line).toBe(true);
      const size = t.size.value ?? "";
      const wall = t.wall.value ?? "";
      if (c.size.head !== knockWords.sizeUnknown) expect(line).toContain(`Size: ${size}`);
      else expect(line).toContain("Size: unknown");
      if (c.walls.head === knockWords.walls.not_applicable) expect(line).toContain("Wall: not applicable");
      else if (c.walls.head !== knockWords.wallsUnknown) expect(line).toContain(`Wall: ${wall}`);
      else expect(line).toContain("Wall: unknown");
      for (const r of [c.walls.reason, c.size.reason]) if (r !== knockWords.noReason) expect(line).toContain(`(${r})`);
    }
  });

  it("S107-AC8: the card is built from the answer's tower found by id, none for an id it lacks", () => {
    expect(towerById(sample.towers, sample.towers[3]!.id)).toBe(sample.towers[3]);
    expect(towerById(sample.towers, "no-such-tower")).toBeNull();
    expect(towerById(sample.towers, null)).toBeNull();
  });
});
