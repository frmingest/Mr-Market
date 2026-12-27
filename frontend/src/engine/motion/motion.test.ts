import { describe, it, expect } from "vitest";
import { newLoopCounter, fadeMs, loopsAllowed } from "./motion";

describe("motion", () => {
  it("S301-AC14: under reduced motion no loop may start and no fade runs", () => {
    expect(loopsAllowed(true)).toBe(false);
    expect(fadeMs(true, 300)).toBe(0);
  });
  it("S301-AC14: without reduced motion loops and fades are allowed", () => {
    expect(loopsAllowed(false)).toBe(true);
    expect(fadeMs(false, 300)).toBe(300);
  });
  it("S301-AC14: an unknown preference is treated as reduced (the safe side)", () => {
    expect(loopsAllowed(undefined)).toBe(false);
    expect(fadeMs(undefined, 300)).toBe(0);
  });
  it("S301-AC14: the counter counts loops and refuses one under reduced motion", () => {
    const c = newLoopCounter(() => true);
    expect(c.start("sway")).toBe(false);
    expect(c.count()).toBe(0);
  });
  it("S301-AC8: the counter counts and stops loops by name; stopping twice is safe", () => {
    const c = newLoopCounter(() => false);
    expect(c.count()).toBe(0);
    expect(c.start("a")).toBe(true);
    expect(c.start("b")).toBe(true);
    expect(c.start("a")).toBe(true);
    expect(c.count()).toBe(2);
    c.stop("a");
    c.stop("a");
    expect(c.count()).toBe(1);
  });
  it("S301-AC14: if the preference turns on later, loops are dropped to 0", () => {
    let reduced = false;
    const c = newLoopCounter(() => reduced);
    c.start("a");
    reduced = true;
    expect(c.count()).toBe(0);
  });
});
