import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { whatChangedWords } from "../data/words/whatChanged";
import {
  LAST_LOOK_KEY,
  cardFor,
  loadLastLook,
  lookMoved,
  lookOpened,
  parseLastLook,
  questionLine,
  resultLine,
  saveLastLook,
  slotOrder,
  startCard,
  weekday,
  type LookStorage,
  type Pick,
  type ShownCard,
  type WhatChangedAnswer,
  type WhatChangedCard,
} from "./whatChangedLogic";

const card = (over: Partial<WhatChangedCard> = {}): WhatChangedCard => ({
  tower: "ash",
  was: "cheery",
  now: "gloomy",
  right: "price",
  changed: null,
  ...over,
});
const answer = (cards: WhatChangedCard[], since: string | null = "2026-12-07"): WhatChangedAnswer => ({ today: "2026-12-14", since, cards });
const shown = (over: Partial<WhatChangedCard> = {}) => cardFor(answer([card(over)]), "ash")!;

function strings(v: unknown): string[] {
  return typeof v === "string" ? [v] : Object.values(v as object).flatMap(strings);
}

function memory(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  const store: LookStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  return { store, data };
}

describe("what changed: which card", () => {
  it("S105-AC1: the cart's tower of the day gets its card, with the spec's question", () => {
    const c = cardFor(answer([card({ tower: "birch", now: "giddy" }), card()]), "ash");
    expect(c?.tower).toBe("ash");
    expect(questionLine(c!)).toBe("He was Cheery on Monday. Now he's Gloomy. What changed?");
  });

  it("S105-AC1: another tower's counted card is ignored (plan decision 6)", () => {
    expect(cardFor(answer([card({ tower: "birch" })]), "ash")).toBeNull();
  });

  it("S105-AC2: no answer, no cards, no last look or no cart tower gives no card", () => {
    expect(cardFor(null, "ash")).toBeNull();
    expect(cardFor(answer([]), "ash")).toBeNull();
    expect(cardFor(answer([card()], null), "ash")).toBeNull();
    expect(cardFor(answer([card()]), null)).toBeNull();
  });

  it("S105-AC2: a card with words the yard does not know is no card, never a guess", () => {
    for (const bad of [
      { was: "masked" },
      { now: "asleep" },
      { now: "" },
      { right: "maybe" },
      { right: "business", changed: null },
      { right: "business", changed: { fact: "price", value: "10" } },
    ] as Partial<WhatChangedCard>[]) {
      expect(cardFor(answer([card(bad)]), "ash"), JSON.stringify(bad)).toBeNull();
    }
    expect(cardFor(answer([card()], "2026-02-30"), "ash")).toBeNull();
    expect(cardFor({ today: null, since: "2026-12-07", cards: null as unknown as WhatChangedCard[] }, "ash")).toBeNull();
  });

  it("S105-AC1: the weekday is the last look's UTC weekday", () => {
    expect(weekday("1970-01-01")).toBe("thursday");
    expect(weekday("2026-12-14")).toBe("monday");
    expect(weekday("2026-12-13")).toBe("sunday");
    expect(weekday("1969-12-31")).toBe("wednesday");
    for (const d of [null, undefined, "", "Monday", "2026-13-01"]) expect(weekday(d)).toBeNull();
  });
});

describe("what changed: slot order", () => {
  it("S105-AC1: with no last slot the right answer is first; the other two keep the spec's order", () => {
    expect(slotOrder("fog", null)).toEqual({ slot: 0, order: ["fog", "price", "business"] });
    expect(slotOrder("price", undefined)).toEqual({ slot: 0, order: ["price", "business", "fog"] });
  });

  it("S105-AC1: the right slot moves on one place each card, wrapping after the third", () => {
    for (const right of ["price", "business", "fog"] as Pick[]) {
      let last: number | null = null;
      const slots: number[] = [];
      for (let i = 0; i < 4; i++) {
        const { slot, order } = slotOrder(right, last);
        expect(order[slot]).toBe(right);
        expect([...order].sort()).toEqual(["business", "fog", "price"]);
        slots.push(slot);
        last = slot;
      }
      expect(slots).toEqual([0, 1, 2, 0]);
    }
  });

  it("S105-AC1: a stored slot that is not 0, 1 or 2 counts as none", () => {
    for (const s of [3, -1, 1.5, NaN]) expect(slotOrder("business", s).slot).toBe(0);
  });
});

describe("what changed: result lines", () => {
  it("S105-AC3: a price card: caught says only the price moved; missed says the walls are the same", () => {
    const c = shown();
    expect(resultLine(c, "price")).toBe("Caught it: only the price moved.");
    expect(resultLine(c, "business")).toBe("Missed: its walls are the same as Monday.");
    expect(resultLine(c, "fog")).toBe("Missed: its walls are the same as Monday.");
  });

  it("S105-AC3: a business card names the first fact that changed", () => {
    const line = (fact: string, value: string | null, pick: Pick = "business") =>
      resultLine(shown({ right: "business", changed: { fact, value } }), pick);
    expect(line("wall", "brick")).toBe("Caught it: its walls went brick.");
    expect(line("wall", "brick", "price")).toBe("Missed: its walls went brick.");
    expect(line("returns_record", "Thin")).toBe("Caught it: its returns record went Thin.");
    expect(line("returns_record", "thin")).toBe("Caught it: its returns record went Thin.");
    expect(line("statement_date", "2026-12-01")).toBe("Caught it: a new report landed.");
    expect(line("thesis_flag", "broken")).toBe("Caught it: its thesis flag is not what it was.");
    expect(line("analysis_date", "2026-12-10")).toBe("Caught it: a new analysis landed.");
    expect(line("returns_record", null)).toBe("Caught it: its returns record went into fog.");
    expect(line("statement_date", null)).toBe("Caught it: its report date went into fog.");
  });

  it("S105-AC3: a word the yard does not know is never shown raw", () => {
    const odd = "<b>Sell now</b>";
    expect(resultLine(shown({ right: "business", changed: { fact: "wall", value: odd } }), "business")).toBe(
      "Caught it: its walls are not what they were.",
    );
    expect(resultLine(shown({ right: "business", changed: { fact: "returns_record", value: odd } }), "business")).toBe(
      "Caught it: its returns record is not what it was.",
    );
  });

  it("S105-AC4: a fog card: Can't tell yet is right, the other two are wrong", () => {
    const c = shown({ right: "fog" });
    expect(resultLine(c, "fog")).toBe("Caught it: too foggy to tell.");
    expect(resultLine(c, "price")).toBe("Missed: too foggy to tell.");
    expect(resultLine(c, "business")).toBe("Missed: too foggy to tell.");
  });

  it("S105-AC5: no question or result line, on any card and pick, carries a price move", () => {
    const move = /%|[+-]\s?\d|\d|\b(daily|weekly|yesterday|rose|fell|up by|down by|percent)\b|\{\w+\}/i;
    const cards: ShownCard[] = [
      shown(),
      shown({ right: "fog", was: "glum", now: "giddy" }),
      ...["basalt", "granite", "brick", "timber", "rotted", null, "x"].map((v) => shown({ right: "business", changed: { fact: "wall", value: v } })),
      ...["Strong", "Mixed", "Thin", null].map((v) => shown({ right: "business", changed: { fact: "returns_record", value: v } })),
      ...["statement_date", "thesis_flag", "analysis_date"].flatMap((f) =>
        ["2026-12-01", null].map((v) => shown({ right: "business", changed: { fact: f, value: v } })),
      ),
    ];
    for (const c of cards) {
      const texts = [questionLine(c), ...(["price", "business", "fog"] as Pick[]).map((p) => resultLine(c, p))];
      for (const t of texts) expect(t, t).not.toMatch(move);
    }
  });
});

describe("what changed: words", () => {
  const all = strings(whatChangedWords);

  it("S105-AC8: no trade word in any card string (ET-9)", () => {
    const et9 = /\b(buy|sell|trade|order|target price|entry|exit|act now|opportunit|deal)/i;
    for (const s of all) expect(s, s).not.toMatch(et9);
  });

  it("S105-AC8: no string counts visits, days, streaks or right answers", () => {
    const count = /\b\d+\s+of\s+\d+\b|\{n\}|\{count\}|streak|visit|in a row|(\d+|\{\w+\})\s*days?\b|times|score|points?\b|\bright answers?\b|correct/i;
    for (const s of all) expect(s, s).not.toMatch(count);
  });

  it("S105-AC5: no price change or percentage in any card string", () => {
    const move = /%|(^|\s)[+-]\s?\d|\d|\{price\}|\{amount\}|\b(daily|weekly|yesterday|rose|fell|percent)\b/i;
    for (const s of all) expect(s, s).not.toMatch(move);
  });

  it("S105-AC1: the buttons and key results are the spec's words; his line is 12 words or fewer", () => {
    expect(whatChangedWords.answers).toEqual({ price: "Only the price", business: "The business", fog: "Can't tell yet" });
    const longest = questionLine({ ...shown(), was: "cheery", weekday: "wednesday" });
    expect(longest.split(/\s+/).length, longest).toBeLessThanOrEqual(12);
  });

  it("S105-AC6: the logic reads no price, amount or later night", () => {
    const src = readFileSync(fileURLToPath(new URL("./whatChangedLogic.ts", import.meta.url)), "utf8");
    const code = src.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replaceAll("W.what.price", "");
    expect(code).not.toMatch(/\.price\b|\bamount\b|\bworth\b|\bcurrency\b|Date\.now|new Date\(|fetch\(/);
  });

  it("S105-AC6: the card, its hook and its fetch read no price and play no sound or motion", () => {
    for (const f of ["../hud/WhatChangedCard.tsx", "./useWhatChanged.ts", "../api/whatChanged.ts"]) {
      const src = readFileSync(fileURLToPath(new URL(f, import.meta.url)), "utf8");
      const code = src.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(code, f).not.toMatch(/\.price\b|\bamount\b|\bworth\b|\bcurrency\b|Audio|\.play\(|confetti|animat|transition|requestAnimationFrame/i);
    }
    const css = readFileSync(fileURLToPath(new URL("../hud/hud.css", import.meta.url)), "utf8");
    for (const rule of css.match(/\.what-changed[^{]*\{[^}]*\}/g) ?? []) expect(rule).not.toMatch(/animation|transition/);
  });
});

describe("what changed: the last look", () => {
  it("S105-AC2: a good stored look comes back; anything else is no last look", () => {
    expect(parseLastLook(JSON.stringify({ day: "2026-12-07", slot: 2 }))).toEqual({ day: "2026-12-07", slot: 2 });
    expect(parseLastLook(JSON.stringify({ day: "2026-12-07" }))).toEqual({ day: "2026-12-07", slot: null });
    for (const raw of [null, "", "nope", "[]", "null", JSON.stringify({ day: "2026-02-30", slot: 0 }), JSON.stringify({ day: "2026-12-07", slot: 3 }), JSON.stringify({ slot: 1 })]) {
      expect(parseLastLook(raw), String(raw)).toBeNull();
    }
  });

  it("S105-AC2: the day moves to today; the slot stays until a card opens", () => {
    expect(lookMoved(null, "2026-12-14")).toEqual({ day: "2026-12-14", slot: null });
    expect(lookMoved({ day: "2026-12-07", slot: 1 }, "2026-12-14")).toEqual({ day: "2026-12-14", slot: 1 });
    expect(lookMoved({ day: "2026-12-07", slot: 1 }, null)).toEqual({ day: "2026-12-07", slot: 1 });
    expect(lookOpened({ day: "2026-12-14", slot: 1 }, 2)).toEqual({ day: "2026-12-14", slot: 2 });
  });

  it("S105-AC2: one key, written and read back; blocked storage never throws", () => {
    const m = memory();
    saveLastLook({ day: "2026-12-14", slot: 0 }, () => m.store);
    expect([...m.data.keys()]).toEqual([LAST_LOOK_KEY]);
    expect(LAST_LOOK_KEY).toBe("mm.lastLook");
    expect(loadLastLook(() => m.store)).toEqual({ day: "2026-12-14", slot: 0 });
    const blocked: LookStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(loadLastLook(() => blocked)).toBeNull();
    expect(() => saveLastLook({ day: "2026-12-14", slot: 0 }, () => blocked)).not.toThrow();
  });
});

describe("what changed: one load", () => {
  const look = { day: "2026-12-07", slot: 0 };
  it("S105-AC1: a counted change for the cart's tower opens its card one slot on, and stores today with that slot", () => {
    const s = startCard(answer([card({ right: "fog" })]), look, "ash");
    expect(s.card?.tower).toBe("ash");
    expect(s.order).toEqual(["price", "fog", "business"]);
    expect(s.save).toEqual({ day: "2026-12-14", slot: 1 });
  });
  it("S105-AC2: no last look, another tower, or an answer for another day opens nothing; the day still moves", () => {
    expect(startCard(answer([card()], null), null, "ash")).toEqual({ save: { day: "2026-12-14", slot: null }, card: null, order: [] });
    expect(startCard(answer([card({ tower: "birch" })]), look, "ash")).toEqual({ save: { day: "2026-12-14", slot: 0 }, card: null, order: [] });
    expect(startCard(answer([card()], "2026-12-01"), look, "ash").card).toBeNull();
  });
  it("S105-AC2: no frame yet (today null) stores nothing and opens nothing", () => {
    expect(startCard({ today: null, since: null, cards: [] }, null, "ash")).toEqual({ save: null, card: null, order: [] });
    expect(startCard({ today: "2026-12-07", since: null, cards: [] }, look, "ash").save).toBeNull();
  });
});
