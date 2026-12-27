import { describe, expect, it } from "vitest";
import { canvasName, newAnnouncer, newPlaceAnnouncer } from "./accessLogic";

describe("accessLogic", () => {
  it("S301-AC14: the canvas name holds the place and how to move", () => {
    expect(canvasName("Practice yard", "Walk with the arrow keys or the stick.")).toBe("Practice yard. Walk with the arrow keys or the stick.");
  });
  it("S301-AC14: a missing name or hint never leaves a bare full stop", () => {
    expect(canvasName("Practice yard", "")).toBe("Practice yard");
    expect(canvasName("", "Walk with the arrow keys or the stick.")).toBe("Walk with the arrow keys or the stick.");
    expect(canvasName("", "")).toBe("");
    expect(canvasName(undefined, undefined)).toBe("");
  });
  it("S302-AC5: in sample mode the canvas name says Practice after the place", () => {
    expect(canvasName("Practice yard", "Walk with the arrow keys or the stick.", "Practice")).toBe(
      "Practice yard. Practice. Walk with the arrow keys or the stick.",
    );
    expect(canvasName("Practice yard", "", "Practice")).toBe("Practice yard. Practice");
  });
  it("S301-AC14: the live region says the name once", () => {
    const a = newAnnouncer();
    expect(a.say("Practice yard")).toBe("Practice yard");
    expect(a.say("Practice yard")).toBeNull();
    expect(a.say("Practice yard")).toBeNull();
  });
  it("S301-AC14: an empty line is never said", () => {
    const a = newAnnouncer();
    expect(a.say("")).toBeNull();
    expect(a.say("  ")).toBeNull();
    expect(a.say(undefined)).toBeNull();
    expect(a.say("Practice yard")).toBe("Practice yard");
  });
  it("S103-AC15: each arrival is said once: the memory starts over when the place changes", () => {
    const a = newPlaceAnnouncer();
    expect(a.say("", "Practice yard")).toBe("Practice yard");
    expect(a.say("", "Practice yard")).toBeNull();
    expect(a.say("pip", "Pip's Lemonade")).toBe("Pip's Lemonade");
    expect(a.say("pip", "Pip's Lemonade")).toBeNull();
    expect(a.say("", "Practice yard")).toBe("Practice yard");
    expect(a.say("pip", "Pip's Lemonade")).toBe("Pip's Lemonade");
  });
});
