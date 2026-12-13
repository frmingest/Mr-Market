import { describe, expect, it } from "vitest";
import { byName, cartLook, cartTower, dayNumber, knownMood } from "./cartLogic";

const towers = (...names: string[]) => names.map((name, i) => ({ id: `t${i}`, name }));

describe("cartLogic", () => {
  it("S101-AC19: the turn is in name order, whatever the answer's order", () => {
    const t = towers("Wren Mills", "Ash Foundry", "Moss Ferry");
    expect(byName(t).map((x) => x.name)).toEqual(["Ash Foundry", "Moss Ferry", "Wren Mills"]);
    // Day 0 (1970-01-01) is the first name, day 1 the second: name order, not the answer's order.
    expect(cartTower(t, "1970-01-01")?.name).toBe("Ash Foundry");
    expect(cartTower(t, "1970-01-02")?.name).toBe("Moss Ferry");
  });

  it("S101-AC19: no sort by mood: towers that differ only in mood keep name order", () => {
    const t = [
      { name: "B", mood: { value: "giddy" } },
      { name: "A", mood: { value: "gloomy" } },
      { name: "C", mood: { value: "masked" } },
    ];
    expect(byName(t).map((x) => x.name)).toEqual(["A", "B", "C"]);
  });

  it("S101-AC28: the next name each calendar day, wrapping after the last", () => {
    const t = towers("Ash", "Birch", "Cedar");
    const day = dayNumber("2026-12-01")!;
    const first = cartTower(t, "2026-12-01")!.name;
    const order = ["Ash", "Birch", "Cedar"];
    expect(first).toBe(order[day % 3]);
    expect(cartTower(t, "2026-12-02")!.name).toBe(order[(day + 1) % 3]);
    expect(cartTower(t, "2026-12-03")!.name).toBe(order[(day + 2) % 3]);
    expect(cartTower(t, "2026-12-04")!.name).toBe(first);
  });

  it("S101-AC28: the same answer and date give the same tower, whatever the clock", () => {
    const t = towers("Ash", "Birch", "Cedar", "Dock");
    expect(cartTower(t, "2026-12-01")!.name).toBe(cartTower([...t].reverse(), "2026-12-01")!.name);
  });

  it("S101-AC28: no date, or a date that is not real, shows the first name", () => {
    const t = towers("Cedar", "Ash");
    for (const d of [null, undefined, "", "yesterday", "2026-02-30", "2026-13-01", "2026-12-1"]) {
      expect(cartTower(t, d)!.name, String(d)).toBe("Ash");
    }
  });

  it("S101-AC28: no towers is an empty cart", () => {
    expect(cartTower([], "2026-12-01")).toBeNull();
    expect(cartLook("ready", null)).toBe("empty");
  });

  it("S101-AC28: empty or repeated names never throw and keep the answer's order among equals", () => {
    const t = [{ id: "x", name: "" }, { id: "y", name: "Ash" }, { id: "z", name: "Ash" }, { id: "w", name: "" }];
    expect(byName(t).map((x) => x.id)).toEqual(["x", "w", "y", "z"]);
    expect(() => cartTower(t, "2026-12-01")).not.toThrow();
  });

  it("S101-AC1: each of the four moods is the cart's look", () => {
    for (const v of ["gloomy", "glum", "cheery", "giddy"] as const) expect(cartLook("ready", { mood: { value: v } })).toBe(v);
  });

  it("S101-AC2: Masked is Masked, and an unknown mood value reads as Masked, never a mood", () => {
    expect(cartLook("ready", { mood: { value: "masked" } })).toBe("masked");
    for (const v of ["", "happy", null, undefined, 3]) expect(knownMood(v)).toBe("masked");
  });

  it("S101-AC29: Asleep is Asleep", () => {
    expect(cartLook("ready", { mood: { value: "asleep" } })).toBe("asleep");
  });

  it("S101-AC28: before the answer there is no cart; a failed answer is the unreachable look", () => {
    expect(cartLook("pending", null)).toBeNull();
    expect(cartLook("signedOut", null)).toBeNull();
    expect(cartLook("failed", null)).toBe("unreachable");
  });

  it("S101-AC28: day numbers are whole UTC calendar days", () => {
    expect(dayNumber("1970-01-01")).toBe(0);
    expect(dayNumber("1970-01-31")).toBe(30);
    expect(dayNumber("2024-02-29")).toBe(19782);
  });
});
