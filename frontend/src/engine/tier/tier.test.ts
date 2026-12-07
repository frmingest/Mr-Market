import { describe, expect, it } from "vitest";
import { chooseTier, lastStep, tierSettings } from "./tier";

describe("tier", () => {
  it("S301-AC3: only a coarse main pointer gives the phone tier", () => {
    expect(chooseTier({ coarsePointer: true })).toBe("phone");
    expect(chooseTier({ coarsePointer: false })).toBe("desktop");
  });

  it("S301-AC3: a fine-pointer touch laptop gets desktop", () => {
    // Touch points do not matter: only the main pointer's coarseness is read.
    expect(chooseTier({ coarsePointer: false, maxTouchPoints: 10 })).toBe("desktop");
  });

  it("S301-AC3: an unknown pointer gets desktop, not the phone", () => {
    expect(chooseTier({ coarsePointer: undefined })).toBe("desktop");
    expect(chooseTier({})).toBe("desktop");
  });

  it("S301-AC3: desktop settings follow rule 8 (dpr at most 2, one 1024 sun map, no post-process)", () => {
    expect(tierSettings("desktop", 0, 3)).toEqual({
      dpr: 2,
      shadowMapSize: 1024,
      blobShadow: false,
      outline: "characters",
      postProcessing: false,
    });
    expect(tierSettings("desktop", 0, 1).dpr).toBe(1);
  });

  it("S301-AC3: phone settings follow rule 8 (dpr at most 1.5, no shadow map, blob shadow)", () => {
    expect(tierSettings("phone", 0, 3)).toEqual({
      dpr: 1.5,
      shadowMapSize: 0,
      blobShadow: true,
      outline: "characters",
      postProcessing: false,
    });
    expect(tierSettings("phone", 0, 1).dpr).toBe(1);
  });

  it("S301-AC3: the steps are ordered full, lower resolution, then no shadow map (desktop)", () => {
    expect(lastStep("desktop")).toBe(2);
    expect(tierSettings("desktop", 1, 3)).toMatchObject({ dpr: 1.25, shadowMapSize: 1024 });
    expect(tierSettings("desktop", 2, 3)).toMatchObject({ dpr: 1.25, shadowMapSize: 0 });
    expect(tierSettings("desktop", 1, 1).dpr).toBe(1);
  });

  it("S301-AC3: the phone has two steps, the second at dpr 1.0", () => {
    expect(lastStep("phone")).toBe(1);
    expect(tierSettings("phone", 1, 3)).toMatchObject({ dpr: 1, shadowMapSize: 0, blobShadow: true });
  });

  it("S301-AC3: a step past the end or a bad dpr is clamped, never a better look", () => {
    expect(tierSettings("phone", 9, 3)).toEqual(tierSettings("phone", 1, 3));
    expect(tierSettings("desktop", -4, 3)).toEqual(tierSettings("desktop", 0, 3));
    expect(tierSettings("desktop", 0, Number.NaN).dpr).toBe(1);
    expect(tierSettings("desktop", 0, 0).dpr).toBe(1);
    expect(tierSettings("desktop", 0, -2).dpr).toBe(1);
  });
});
