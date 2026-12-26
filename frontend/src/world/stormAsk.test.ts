// S111-AC5, AC9: the storm prices are asked for at every ring, and only the last ring's answer is shown.
import { describe, expect, it } from "vitest";
import { stormAsker, type PriceAnswer, type TownPrices } from "./stormAsk";
import type { WorldLoad } from "./worldLoad";

const town: WorldLoad = { kind: "pending" };
const ok = (as_of: string) => ({ kind: "ok", storm: { rules_version: "storm_v1", as_of, falls: [], towers: [] } }) as PriceAnswer;

function set() {
  const answers: Array<(a: PriceAnswer) => void> = [];
  const shown: TownPrices[] = [];
  const asker = stormAsker(() => new Promise((done) => answers.push(done)), (got) => shown.push(got));
  return { asker, answers, kinds: () => shown.map((s) => s.prices.kind), last: () => shown.at(-1)!.prices, settle: () => new Promise((r) => setTimeout(r, 0)) };
}

describe("asking for the storm prices", () => {
  it("S111-AC5: every ring asks again, and the old prices do not show meanwhile", async () => {
    const s = set();
    s.asker.ring(town);
    s.answers[0]!(ok("2026-12-01"));
    await s.settle();
    s.asker.end();
    s.asker.ring(town);
    expect(s.answers).toHaveLength(2);
    expect(s.last().kind).toBe("loading");
    s.answers[1]!(ok("2026-12-08"));
    await s.settle();
    expect(s.last()).toEqual(ok("2026-12-08"));
  });
  it("S111-AC9: after a failure the next ring asks again", async () => {
    const s = set();
    s.asker.ring(town);
    s.answers[0]!({ kind: "failed" });
    await s.settle();
    s.asker.end();
    s.asker.ring(town);
    s.answers[1]!(ok("2026-12-01"));
    await s.settle();
    expect(s.kinds()).toEqual(["loading", "failed", "loading", "ok"]);
  });
  it("S111-AC5: an answer that comes late is dropped", async () => {
    const s = set();
    s.asker.ring(town);
    s.asker.ring(town);
    s.answers[1]!(ok("2026-12-08"));
    s.answers[0]!(ok("2026-12-01"));
    await s.settle();
    expect(s.last()).toEqual(ok("2026-12-08"));
    s.asker.ring(town);
    s.asker.end();
    s.answers[2]!(ok("2026-12-09"));
    await s.settle();
    expect(s.last().kind).toBe("loading");
  });
});
