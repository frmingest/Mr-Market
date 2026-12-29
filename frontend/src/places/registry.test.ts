import { describe, expect, it } from "vitest";
import { places, placeById } from "./registry";
import { readBudgets } from "../engine/perf/budgets";
import raw from "../../perf/budgets.json";

const budgets = readBudgets(raw);

describe("place registry", () => {
  it("S301-AC4: the yard is registered", () => {
    expect(placeById("practice-yard")?.name).toBe("Practice yard");
  });
  it("S319-AC1: the courtyard is registered by its name", () => {
    expect(placeById("courtyard")?.name).toBe("Courtyard");
  });
  it("S103-AC1: the yard and a company's land are registered, the Book is not", () => {
    expect(places.map((p) => p.id)).toEqual(["practice-yard", "courtyard", "holding-land"]);
    expect(placeById("book")).toBeUndefined();
    expect(placeById("")).toBeUndefined();
  });
  it("S301-AC4: every registered place has both tiers' draw, triangle and byte limits", () => {
    for (const p of places) {
      for (const k of ["draws", "triangles", "bytes"] as const) {
        for (const t of ["desktop", "phone"] as const) {
          expect(Number.isFinite(p.budgets[k][t]), `${p.id} ${k} ${t}`).toBe(true);
        }
      }
    }
  });
  it("S301-AC4: every registered place has a Plain view with a title and an empty line", () => {
    for (const p of places) {
      expect(p.plainView.title.length).toBeGreaterThan(0);
      expect(p.plainView.empty.length).toBeGreaterThan(0);
    }
  });
  it("S301-AC4: registry budgets equal the budget file's entry", () => {
    for (const p of places) {
      const f = budgets.places[p.id];
      expect(f, `${p.id} in budgets.json`).toBeDefined();
      expect(p.budgets).toEqual({ draws: f.draws, triangles: f.triangles, bytes: f.bytes });
      expect(p.blockAbove).toBe(f.blockAbove);
    }
  });
  it("S301-AC4: the Book is in the file as zeros but not in the registry", () => {
    expect(budgets.places.book.draws).toEqual({ desktop: 0, phone: 0 });
    expect(places.some((p) => p.id === "book")).toBe(false);
  });
  it("S301-AC4: a place without a Plain view fails the check", async () => {
    const { checkPlace } = await import("./registry");
    const good = places[0];
    expect(checkPlace(good)).toEqual([]);
    expect(checkPlace({ ...good, plainView: undefined } as never)).toContain("plainView");
    expect(checkPlace({ ...good, budgets: { ...good.budgets, bytes: { desktop: 1 } } } as never)).toContain("bytes");
  });
});
