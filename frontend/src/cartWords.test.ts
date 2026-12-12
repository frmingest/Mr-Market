import { describe, expect, it } from "vitest";
import { cartWords } from "./data/words/cart";

function strings(v: unknown): string[] {
  return typeof v === "string" ? [v] : Object.values(v as object).flatMap(strings);
}
const all = strings(cartWords);

describe("cart words", () => {
  it("S101-AC13: no trade word (ET-9)", () => {
    const et9 = /\b(buy|sell|trade|order|target price|entry|exit|act now|opportunit|deal)/i;
    for (const s of all) expect(s, s).not.toMatch(et9);
  });
  it("S101-AC13: no string counts visits, days, streaks or reads", () => {
    const count = /\b\d+\s+of\s+\d+\b|\{n\}|streak|visit|in a row|(\d+|\{\w+\})\s*days?\b|times|\bread\b|\bseen\b/i;
    for (const s of all) expect(s, s).not.toMatch(count);
  });
  it("S101-AC13: no urgency or social pressure", () => {
    const push = /today only|hurry|don't miss|everyone|last chance|now!/i;
    for (const s of all) expect(s, s).not.toMatch(push);
  });
  it("S101-AC25: no price change or percentage in any cart string", () => {
    const move = /%|(^|\s)[+-]\s?\d|\b(change[ds]?|rose|fell|gain(ed|s)?|los[st]|since|daily|weekly|yesterday)\b/i;
    for (const s of all) expect(s, s).not.toMatch(move);
  });
  it("S101-AC13: his lines are 12 words or fewer, and the key labels are the spec's", () => {
    for (const s of Object.values(cartWords.shout)) expect(s.split(/\s+/).length, s).toBeLessThanOrEqual(12);
    expect(cartWords.weighIt).toBe("Weigh it");
    expect(cartWords.letHimTalk).toBe("Let him talk");
    expect(cartWords.empty).toBe("No towers to price yet");
    expect(cartWords.unreachable).toBe("Couldn't reach the market today.");
  });
});
