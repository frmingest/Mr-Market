import { describe, expect, it } from "vitest";
import { cartWords } from "../data/words/cart";
import { moodWords } from "../data/words/mood";
import { cartPlain, priceText, shoutLine, slateFor, spokenText, weighLines, type CartTowerFacts } from "./cartLines";

// Made-up numbers and names only (rule 9); the values are strings, as the world answer sends them.
const tower = (over: Partial<CartTowerFacts> = {}): CartTowerFacts => ({
  name: "Pip's Lemonade",
  mood: { value: "glum", reason: null },
  price: { amount: "9", currency: "COIN", as_of: "2026-11-30", reason: null },
  worth_range: { low: "8", middle: "10", high: "12", currency: "COIN", as_of: "2026-10-15", reason: null },
  ...over,
});

describe("cartLines", () => {
  it("S101-AC1: his line carries the stored price as text, unformatted", () => {
    expect(shoutLine(tower())).toBe("Meh. 9 COIN a piece.");
    expect(shoutLine(tower({ mood: { value: "giddy" }, price: { amount: "13.50", currency: "COIN" } }))).toBe("Whee! 13.50 COIN a piece!");
    expect(priceText({ amount: "0.0010", currency: "COIN" })).toBe("0.0010 COIN");
  });
  it("S101-AC2: Masked makes up no number", () => {
    expect(shoutLine(tower({ mood: { value: "masked" } }))).toBe("A price? 9 COIN. Its worth? Who knows!");
    expect(shoutLine(tower({ mood: { value: "masked" }, price: { amount: null, reason: "no price stored" } }))).toBe("Its worth? Who knows!");
  });
  it("S101-AC29: Asleep shows no price", () => {
    const t = tower({ mood: { value: "asleep", reason: "Price is 9 days old" }, price: { amount: null, reason: "price is older than 5 days" } });
    expect(shoutLine(t)).toBe("Zzz. Back soon.");
    expect(weighLines(t)[1]).toBe("Price: price is older than 5 days");
    expect(spokenText(t)).toBe("Mr Market, Pip's Lemonade: Back soon. Price is 9 days old");
  });
  it("S101-AC5: the weigh lines: name, price and date, three guesses and date, S501's label", () => {
    expect(weighLines(tower())).toEqual([
      "Pip's Lemonade",
      "Price: 9 COIN, on 2026-11-30",
      "Worth guesses: low 8, middle 10, high 12 COIN, on 2026-10-15",
      "Some room",
    ]);
  });
  it("S101-AC5: a missing part shows the answer's reason, never a made-up value", () => {
    const t = tower({ mood: { value: "masked", reason: "No worth guess yet" }, worth_range: { low: null, middle: null, high: null, reason: "no worth range stored" } });
    expect(weighLines(t)[2]).toBe("Worth guesses: no worth range stored");
    const noDate = weighLines(tower({ price: { amount: "9", currency: "COIN", as_of: null } }));
    expect(noDate[1]).toBe("Price: 9 COIN, on date not stored");
  });
  it("S101-AC2: a mood value the client does not know reads as Masked, never a throw", () => {
    const t = tower({ mood: { value: "ecstatic", reason: null } });
    expect(shoutLine(t)).toBe("A price? 9 COIN. Its worth? Who knows!");
    expect(weighLines(t)[3]).toBe(moodWords.masked.label);
    expect(spokenText(t)).toBe(`Mr Market, Pip's Lemonade: ${moodWords.masked.label}. ${moodWords.masked.line}`);
  });
  it("S101-AC5: no worth currency leaves no gap", () => {
    expect(weighLines(tower({ worth_range: { low: "8", middle: "10", high: "12", currency: null, as_of: "2026-10-15" } }))[2]).toBe(
      "Worth guesses: low 8, middle 10, high 12, on 2026-10-15",
    );
  });
  it("S101-AC30, S316-AC8: the spoken text is the name, then S501's label, then the line when there is no reason", () => {
    expect(spokenText(tower())).toBe(`Mr Market, Pip's Lemonade: ${moodWords.glum.label}. ${moodWords.glum.line}`);
  });
  it("S101-AC25: no line holds a price change or a percentage", () => {
    const move = /%|(^|\s)[+-]\s?\d|\b(change[ds]?|rose|fell|gain(ed|s)?|los[st]|since|daily|weekly|yesterday|up|down)\b/i;
    const out = (["gloomy", "glum", "cheery", "giddy", "masked", "asleep"] as const).flatMap((v) => {
      const t = tower({ mood: { value: v } });
      return [shoutLine(t), spokenText(t), ...weighLines(t)];
    });
    for (const s of out) expect(s, s).not.toMatch(move);
    expect(cartWords.weigh.title).not.toMatch(move);
  });
  it("S101-AC28: the slate names the tower; no towers is the empty line with nothing to weigh", () => {
    const s = slateFor("glum", tower())!;
    expect(s.name).toBe("Pip's Lemonade");
    expect(s.line).toBe("Meh. 9 COIN a piece.");
    expect(s.weigh).toEqual(weighLines(tower()));
    const e = slateFor("empty", null)!;
    expect(e).toEqual({ name: null, line: "No towers to price yet", spoken: "Mr Market: No towers to price yet", weigh: null });
    expect(slateFor(null, null)).toBeNull();
  });
  it("S101-AC5: a masked tower with no price shows no price on the slate or in the panel, only the reason", () => {
    const t = tower({ mood: { value: "masked", reason: "No worth guess yet" }, price: { amount: null, reason: "no price stored" } });
    const s = slateFor("masked", t)!;
    expect(s.line).toBe("Its worth? Who knows!");
    expect(s.weigh![1]).toBe("Price: no price stored");
    expect(`${s.line} ${s.weigh![1]}`).not.toMatch(/\d/);
  });
  it("S101-AC30: the slate's spoken sentence is the spoken text", () => {
    expect(slateFor("glum", tower())!.spoken).toBe(spokenText(tower()));
  });
  it("S101-AC5: the Plain view repeats the worth panel's lines under Mr Market, plain", () => {
    expect(cartPlain(slateFor("glum", tower()))).toEqual({ title: "Mr Market, plain", lines: weighLines(tower()) });
    expect(cartPlain(slateFor("empty", null))).toEqual({ title: "Mr Market, plain", lines: ["No towers to price yet"] });
    expect(cartPlain(null)).toBeNull();
  });
});
