// The yard's spots are the numbers it had before they became data (S319 plan decision 3).
import { describe, expect, it } from "vitest";
import { yardSpots } from "./plan";

describe("the yard's spots", () => {
  it("S319-AC1: the yard's arrival, helpers and buildings stand where they stood", () => {
    expect(yardSpots).toMatchObject({
      arrival: { x: 0, z: 10, heading: 0 },
      cart: { x: 2, z: 7, w: 2.4, d: 1.6 },
      bell: { x: 4.4, z: 3, w: 1.2, d: 0.8 },
      market: { x: -6.2, z: 1, w: 4.4, d: 3.2 },
      stalls: { first: -10.2, step: -1.35, rows: [4.3, -0.2], perRow: 6, w: 1.1, d: 0.9 },
      library: { x: 8, z: -0.4, w: 4.8, d: 1.8, quarter: 0 },
    });
    expect(yardSpots.people).toEqual([
      { id: "guard", x: -1.9, z: -4.6, turn: 0.25 },
      { id: "scout", x: 1.9, z: -4.6, turn: -0.25 },
      { id: "oracle", x: -3, z: 5.3, turn: 0.75 },
      { id: "partner", x: -4.9, z: 5.9, turn: 0.95 },
    ]);
  });
  it("S319-AC1: the yard's 32 tower places are rows of 8 from z = -17, at scale 1", () => {
    const { places, scale } = yardSpots.towers;
    expect(scale).toBe(1);
    const xs = [-9.8, -7, -4.2, -1.4, 1.4, 4.2, 7, 9.8];
    expect(places).toEqual([-17, -14.2, -11.4, -8.6].flatMap((z) => xs.map((x) => ({ x, z: expect.closeTo(z, 9) }))));
  });
});
