import { describe, expect, it } from "vitest";
import { labelsOn } from "./worldLabelLogic";

describe("worldLabelLogic", () => {
  it("S301-AC14: ?labels=off hides the plates", () => {
    expect(labelsOn("?labels=off")).toBe(false);
    expect(labelsOn("?seed=3&labels=off")).toBe(false);
  });
  it("S301-AC14: no flag, another value, an empty or a missing search shows the plates", () => {
    expect(labelsOn("")).toBe(true);
    expect(labelsOn("?labels=on")).toBe(true);
    expect(labelsOn("?labels=")).toBe(true);
    expect(labelsOn("?label=off")).toBe(true);
    expect(labelsOn(undefined)).toBe(true);
    expect(labelsOn(null)).toBe(true);
  });
});
