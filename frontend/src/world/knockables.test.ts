// S314-AC3 (plate half) and S314-AC5: an advisor is one more thing to stand by, on the one plate.
import { describe, expect, it } from "vitest";
import { peopleWords } from "../data/words/people";
import { plateButton } from "../hud/knockPlateLogic";
import { yardPlan, yardSpots } from "../places/practice-yard/plan";
import { advisorSpots, knockables, nearestKnockable, standingThings, townThings } from "./knockables";
import { REACH } from "./nearestTower";
import { insideId, looksIn } from "./useNear";

const { market: MARKET, library: LIBRARY } = townThings(yardSpots);
const [ORACLE, PARTNER] = advisorSpots(yardSpots, true);

describe("S314-AC3: the plate knows a person", () => {
  it("S314-AC3: the two advisors can be stood by, by name; the guard and the scout cannot", () => {
    expect(advisorSpots(yardSpots, true).map((k) => [k.kind, k.id, k.name])).toEqual([
      ["person", "oracle", "The Oracle"],
      ["person", "partner", "The Partner"],
    ]);
    expect(ORACLE).toMatchObject({ x: -3, z: 5.3, w: 0.8, d: 0.8 });
  });

  it("S314-AC5: no figures drawn, no plate", () => {
    expect(advisorSpots(yardSpots, false)).toEqual([]);
    expect(standingThings(yardSpots, { market: false, library: false, people: false })).toEqual([]);
  });

  it("S314-AC3: one list: towers, then the buildings that stand, then the advisors", () => {
    const things = standingThings(yardSpots, { market: true, library: true, people: true });
    expect(things).toEqual([MARKET, LIBRARY, ORACLE, PARTNER]);
    expect(knockables([], things).map((k) => k.id)).toEqual(["market", "library", "oracle", "partner"]);
  });

  it("S314-AC3: within reach of an advisor, and nothing nearer", () => {
    const all = knockables([], [ORACLE!, PARTNER!]);
    const east = ORACLE!.x + ORACLE!.w / 2;
    expect(nearestKnockable({ x: east + REACH - 0.01, z: ORACLE!.z }, all)?.id).toBe("oracle");
    expect(nearestKnockable({ x: east + REACH + 0.01, z: ORACLE!.z }, all)).toBeNull();
    expect(nearestKnockable(yardPlan.spawn, all)).toBeNull();
  });

  it("S314-AC3: their reaches overlap, and the nearer one is named", () => {
    const all = knockables([], [ORACLE!, PARTNER!]);
    expect(nearestKnockable({ x: -3.6, z: 5.6 }, all)?.id).toBe("oracle");
    expect(nearestKnockable({ x: -4.3, z: 5.7 }, all)?.id).toBe("partner");
  });

  it("S314-AC3: a talk is asked for by id, so stepping from the Oracle to the Partner closes it", () => {
    expect(insideId(ORACLE!)).toBe("oracle");
    expect(insideId(PARTNER!)).toBe("partner");
    expect(insideId(MARKET)).toBe("market");
    expect(insideId(null)).toBeNull();
    expect(looksIn("oracle", ORACLE!)).toBe("oracle");
    expect(looksIn("oracle", PARTNER!)).toBeNull();
    expect(looksIn("oracle", null)).toBeNull();
    // A tower never opens a panel, whatever its id.
    expect(insideId({ ...ORACLE!, kind: "tower" })).toBeNull();
    expect(looksIn("oracle", { ...ORACLE!, kind: "tower" })).toBeNull();
  });

  it('S314-AC3: the plate\'s button says "Talk (K)", on a phone "Talk", and names him to a screen reader', () => {
    expect(plateButton("person", "The Oracle", false)).toEqual({ label: "Talk (K)", spoken: "Talk to The Oracle" });
    expect(plateButton("person", "The Partner", true)).toEqual({ label: "Talk", spoken: "Talk to The Partner" });
    expect(peopleWords.names.partner).toBe("The Partner");
  });

  it("S314-AC3: a tower and a building keep their words", () => {
    expect(plateButton("tower", "Pip's Lemonade", false)).toEqual({ label: "Knock (K)", spoken: "Knock on Pip's Lemonade" });
    expect(plateButton("market", "Marketplace", true).spoken).toContain("Marketplace");
    expect(plateButton("library", "Library", false)).toEqual(plateButton("market", "Library", false));
  });
});
