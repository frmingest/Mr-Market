import { describe, expect, it } from "vitest";
import { CART_POSES, silhouetteKey } from "./cartPoses";

const moods = ["gloomy", "glum", "cheery", "giddy"] as const;

describe("cartPoses", () => {
  it("S101-AC1: four moods, four poses: no two share a silhouette", () => {
    const keys = moods.map((m) => silhouetteKey(CART_POSES[m]));
    expect(new Set(keys).size).toBe(4);
  });
  it("S101-AC1: each mood has the spec's pose and prop", () => {
    expect(CART_POSES.gloomy.props).toContain("rainCloud");
    expect(CART_POSES.gloomy.bodyLean).toBeGreaterThan(CART_POSES.glum.bodyLean);
    expect(CART_POSES.glum.arms).toBe("pockets");
    expect(CART_POSES.glum.headDown).toBeGreaterThan(0);
    expect(CART_POSES.cheery.props).toContain("whistleNote");
    expect(CART_POSES.giddy.onCart).toBe(true);
    expect(CART_POSES.giddy.props).toContain("jugglingBalls");
  });
  it("S101-AC1: Gloomy and Glum tip to worth, Cheery and Giddy to price", () => {
    expect([CART_POSES.gloomy.scale, CART_POSES.glum.scale]).toEqual(["worth", "worth"]);
    expect([CART_POSES.cheery.scale, CART_POSES.giddy.scale]).toEqual(["price", "price"]);
  });
  it("S101-AC2: Masked wears a mask, the worth pan sits in mist, no mood pose", () => {
    const m = CART_POSES.masked;
    expect(m.props).toEqual(expect.arrayContaining(["mask", "mistPan"]));
    expect(m.scale).toBe("level");
    for (const mood of moods) expect(silhouetteKey(m)).not.toBe(silhouetteKey(CART_POSES[mood]));
  });
  it("S101-AC29: Asleep is shutters and a Back soon board, never a mood", () => {
    const a = CART_POSES.asleep;
    expect(a.hidden).toBe(true);
    expect(a.props).toEqual(expect.arrayContaining(["shutters", "backSoonBoard"]));
    expect(a.scale).toBe("level");
  });
  it("S101-AC1: all six looks differ pairwise, by shape alone", () => {
    const keys = Object.values(CART_POSES).map(silhouetteKey);
    expect(new Set(keys).size).toBe(6);
  });
});
