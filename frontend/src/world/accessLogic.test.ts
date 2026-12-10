import { describe, expect, it } from "vitest";
import { canvasName, newAnnouncer } from "./accessLogic";

describe("accessLogic", () => {
  it("S301-AC7: the canvas name holds the place and how to move", () => {
    expect(canvasName("Practice yard", "Walk with the arrow keys or the stick.")).toBe("Practice yard. Walk with the arrow keys or the stick.");
  });
  it("S301-AC7: a missing name or hint never leaves a bare full stop", () => {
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
  it("S301-AC7: the live region says the name once", () => {
    const a = newAnnouncer();
    expect(a.say("Practice yard")).toBe("Practice yard");
    expect(a.say("Practice yard")).toBeNull();
    expect(a.say("Practice yard")).toBeNull();
  });
  it("S301-AC7: an empty line is never said", () => {
    const a = newAnnouncer();
    expect(a.say("")).toBeNull();
    expect(a.say("  ")).toBeNull();
    expect(a.say(undefined)).toBeNull();
    expect(a.say("Practice yard")).toBe("Practice yard");
  });
});
