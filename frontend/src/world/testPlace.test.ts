import { describe, expect, it } from "vitest";
import { COURTYARD_OPEN } from "./courtyardOpen";
import { testPlace } from "./testPlace";

describe("S319-AC1: who gets the courtyard", () => {
  it("S319-AC1: the switch is shut until its browser tests stand, so nobody gets it live", () => {
    expect(COURTYARD_OPEN).toBe(false);
  });

  it("S319-AC1: a test may name a place and a start spot; unknown, stale or empty input asks for nothing", () => {
    expect(testPlace("?place=courtyard&at=0,70")).toEqual({ place: "courtyard", at: { x: 0, z: 70 } });
    expect(testPlace("?place=yard")).toEqual({ place: "yard", at: null });
    for (const search of ["", "?place=land&at=", "?place=Courtyard&at=1", "?at=1,2,3", "?at=a,b", "?at=1,", "?at=Infinity,0"]) {
      expect(testPlace(search), search).toEqual({ place: null, at: null });
    }
  });
});
