import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ANSWERS, DAYS, LAST_WEEK, cleanRun, dayLines, judge, opensFourDays } from "./fourDays";
import { yardWords } from "./words";

const W = yardWords.fourDays;
const sample = JSON.parse(readFileSync(new URL("../../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
const pip = sample.towers.find((t: { id: string }) => t.id === "pip");

/** S501-AC2's zones, as a second route: under low gloomy, under middle glum, up to and including high cheery, above giddy. */
function zone(price: number, low: number, middle: number, high: number): string {
  if (price < low) return "gloomy";
  if (price < middle) return "glum";
  if (price <= high) return "cheery";
  return "giddy";
}

describe("Mr Market's four days", () => {
  it("S102-AC5: last week matches the sample town's Pip as numbers; each day's mood is its zone; no price on a guess", () => {
    expect(pip, "the sample town has Pip's Lemonade").toBeDefined();
    expect(Number(LAST_WEEK.price)).toBe(Number(pip.price.amount));
    expect(Number(LAST_WEEK.low)).toBe(Number(pip.worth_range.low));
    expect(Number(LAST_WEEK.middle)).toBe(Number(pip.worth_range.middle));
    expect(Number(LAST_WEEK.high)).toBe(Number(pip.worth_range.high));
    expect(LAST_WEEK.mood).toBe(pip.mood.value);
    const g = [Number(LAST_WEEK.low), Number(LAST_WEEK.middle), Number(LAST_WEEK.high)] as const;
    expect(zone(Number(LAST_WEEK.price), ...g)).toBe(LAST_WEEK.mood);
    for (const d of [LAST_WEEK, ...DAYS]) {
      expect(zone(Number(d.price), ...g), d.price).toBe(d.mood);
      expect(g, `${d.price} sits on a guess`).not.toContain(Number(d.price));
    }
  });

  it("S102-AC5: Thursday is the giddy day, so a rise is a mood too", () => {
    expect(DAYS.map((d) => d.mood)).toEqual(["gloomy", "gloomy", "gloomy", "giddy"]);
    expect(DAYS.map((d) => d.right)).toEqual(["price", "owes", "made", "price"]);
  });

  it("S102-AC2: each day names the day, last week, the shout, the ledger, the question and three answers in one order", () => {
    const mon = dayLines(0)!;
    expect(mon.heading).toBe("Monday");
    expect(mon.lastWeek).toBe("Last week he was Cheery: 5 coins a piece.");
    expect(mon.today).toBe("Today he is Gloomy.");
    expect(mon.shout).toBe("Doom! Gloom! 3 coins a piece!");
    expect(mon.ledger).toBe("Pip's ledger: Same lemons, same stand, same cups.");
    expect(mon.question).toBe("What changed?");
    expect(dayLines(1)!.ledger).toBe("Pip's ledger: The fridge broke. Pip borrowed to fix it.");
    expect(dayLines(2)!.ledger).toBe("Pip's ledger: A rainy summer. Fewer cups poured.");
    expect(dayLines(3)!.shout).toBe("Whee! 7 coins a piece!");
    expect(dayLines(3)!.today).toBe("Today he is Giddy.");
    for (let i = 0; i < DAYS.length; i++) {
      expect(dayLines(i)!.answers.map((a) => a.label)).toEqual(["Only the price", "It owes more now", "It made less this year"]);
    }
  });

  it("S102-AC3, S102-AC7: every answer on every day gets Caught it or Missed with the reason, and a miss names the right answer", () => {
    for (let i = 0; i < DAYS.length; i++) {
      for (const pick of ANSWERS) {
        const j = judge(i, pick)!;
        const why = W.why[DAYS[i]!.day];
        expect(j.right).toBe(pick === DAYS[i]!.right);
        if (j.right) {
          expect(j.line).toBe(`Caught it: ${why}`);
          expect(j.answer).toBeNull();
        } else {
          expect(j.line).toBe(`Missed: ${why}`);
          expect(j.answer).toBe(`The answer was: ${W.answers[DAYS[i]!.right]}.`);
        }
        // S102-AC7: every line the player reads after a pick, as composed, has 12 words or fewer.
        for (const l of [j.line, j.answer ?? ""]) expect(l.split(/\s+/).filter(Boolean).length, l).toBeLessThanOrEqual(12);
      }
    }
  });

  it("S102-AC3: a bad day or an unknown pick is judged null, never right", () => {
    for (const i of [-1, 4, 1.5, NaN]) expect(judge(i, "price")).toBeNull();
    for (const p of ["", "business", "Only the price", null, undefined, 1, "__proto__"]) expect(judge(0, p)).toBeNull();
    for (const i of [-1, 4, 0.5]) expect(dayLines(i)).toBeNull();
  });

  it("S102-AC3, S102-AC4: Monday to Wednesday lead on with Next day, Thursday leads to the lessons", () => {
    expect([0, 1, 2, 3].map((i) => dayLines(i)!.next)).toEqual(["Next day", "Next day", "Next day", "The lessons"]);
  });

  it("S102-AC4: the three lessons and Back to the yard are the spec's words", () => {
    expect(W.lessons).toEqual([
      "The price fell. The business did not.",
      "A high price doesn't make better lemonade.",
      "If the business changes, that is news.",
    ]);
    expect(W.back).toBe("Back to the yard");
  });

  it("S102-AC1: only Pip's card in practice opens the four days", () => {
    expect(opensFourDays("pip", true)).toBe(true);
    expect(opensFourDays("pip", false)).toBe(false);
    for (const id of ["bmiw", "", null, undefined, "Pip's Lemonade"]) expect(opensFourDays(id, true)).toBe(false);
    expect(W.open).toBe("Watch his four days");
  });

  it("S108-AC6: one of 81 runs opens the page, the one where every day is caught", () => {
    const runs = ANSWERS.flatMap((a) => ANSWERS.flatMap((b) => ANSWERS.flatMap((c) => ANSWERS.map((d) => [a, b, c, d]))));
    expect(new Set(runs.map(String)).size).toBe(81);
    const clean = runs.filter(cleanRun);
    expect(clean).toEqual([["price", "owes", "made", "price"]]);
    // The second route: the days' own judge calls each of its picks caught.
    expect(runs.filter((r) => r.every((p, i) => judge(i, p)?.right === true))).toEqual(clean);
  });

  it("S108-AC6: a run cut short, too long or unknown never opens it", () => {
    for (const bad of [[], ["price", "owes", "made"], ["price", "owes", "made", "price", "price"], [null, "owes", "made", "price"], ["price", "price", "owes", "made"]]) {
      expect(cleanRun(bad), String(bad)).toBe(false);
    }
  });
});
