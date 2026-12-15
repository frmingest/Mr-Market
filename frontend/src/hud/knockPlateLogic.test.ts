import { describe, expect, it } from "vitest";
import { isKnockKey, knockLabel } from "./knockPlateLogic";

describe("knockPlateLogic", () => {
  it("S107-AC1: only K with no modifier, outside a text field, knocks", () => {
    expect(isKnockKey("KeyK", {}, "BODY")).toBe(true);
    expect(isKnockKey("KeyK", {}, "CANVAS")).toBe(true);
    expect(isKnockKey("KeyK", {}, undefined)).toBe(true);
    expect(isKnockKey("KeyE", {}, "BODY")).toBe(false);
    expect(isKnockKey(undefined, {}, "BODY")).toBe(false);
    for (const m of [{ alt: true }, { ctrl: true }, { meta: true }, { shift: true }]) expect(isKnockKey("KeyK", m, "BODY")).toBe(false);
    for (const tag of ["INPUT", "textarea", "SELECT"]) expect(isKnockKey("KeyK", {}, tag)).toBe(false);
  });
  it("S107-AC7: the Knock button is named Knock on and the company's name", () => {
    expect(knockLabel("Pip's Lemonade")).toBe("Knock on Pip's Lemonade");
    expect(knockLabel("A $& Co")).toBe("Knock on A $& Co");
  });
});
