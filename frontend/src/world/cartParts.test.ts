import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { beamTurn, cartParts, CART_TOP } from "./cartParts";
import { partGeometry } from "./partGeometry";

type Look = Parameters<typeof cartParts>[0];
const ids = (look: Look) => cartParts(look).map((p) => p.id);
/** The middle of a part as it is drawn, in the cart's frame. */
const at = (look: Look, id: string) => {
  const g = partGeometry(cartParts(look).filter((p) => p.id === id))!;
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new Vector3());
  g.dispose();
  return c;
};
const LOOKS = ["gloomy", "glum", "cheery", "giddy", "masked", "asleep", "empty", "unreachable"] as const;

describe("cartParts", () => {
  it("S101-AC1: each mood draws him with the cart and the spec's prop", () => {
    expect(ids("gloomy")).toEqual(expect.arrayContaining(["cart-body", "head", "cloud-1"]));
    expect(ids("glum")).toEqual(expect.arrayContaining(["cart-body", "head", "arm-left"]));
    expect(ids("cheery")).toEqual(expect.arrayContaining(["note-head-0"]));
    expect(ids("giddy")).toEqual(expect.arrayContaining(["ball-1", "ball-2", "ball-3"]));
  });
  it("S101-AC1: Giddy stands on the cart; the others stand beside it", () => {
    expect(at("giddy", "leg-left").y).toBeGreaterThan(CART_TOP);
    for (const m of ["gloomy", "glum", "cheery"] as const) expect(at(m, "leg-left").y).toBeLessThan(CART_TOP);
  });
  it("S101-AC1: Gloomy slumps: his head sits lower and further forward than Cheery's", () => {
    const g = at("gloomy", "head");
    const c = at("cheery", "head");
    expect(g.y).toBeLessThan(c.y);
    expect(g.z).toBeGreaterThan(c.z);
  });
  it("S316-AC4, S101-AC1: the lower pan is the heavier side", () => {
    for (const m of ["gloomy", "glum"] as const) expect(at(m, "scale-pan-worth").y, m).toBeLessThan(at(m, "scale-pan-price").y - 0.1);
    for (const m of ["cheery", "giddy"] as const) expect(at(m, "scale-pan-price").y, m).toBeLessThan(at(m, "scale-pan-worth").y - 0.1);
    for (const m of ["masked", "asleep", "empty"] as const) expect(at(m, "scale-pan-price").y, m).toBeCloseTo(at(m, "scale-pan-worth").y, 6);
    expect(beamTurn("level")).toBe(0);
  });
  it("S316-AC4: plank sides, spoked wheels, two handles, a chalked slate and a brass scale with a pale block and a dark ball", () => {
    for (const l of LOOKS.filter((x) => x !== "unreachable")) {
      const parts = cartParts(l);
      const has = (start: string) => parts.filter((p) => p.id.startsWith(start));
      expect([has("cart-side-").length, has("cart-wheel-").length, has("cart-spoke-").length, has("cart-handle-").length], l).toEqual([6, 2, 8, 3]);
      expect(has("chalk-").every((p) => p.shape.kind === "box" && p.colour === "chalkMark"), l).toBe(true); // straight strokes, no letter or digit
      expect(has("chalk-").length, l).toBeGreaterThan(1);
      for (const pan of ["worth", "price"]) {
        expect(parts.find((p) => p.id === `scale-pan-${pan}`)?.colour, l).toBe("brass");
        expect(at(l, `weight-${pan}`).y, `${l}: the ${pan} weight sits in its pan`).toBeGreaterThan(at(l, `scale-pan-${pan}`).y);
      }
      expect(parts.find((p) => p.id === "weight-worth")).toMatchObject({ shape: { kind: "box" }, colour: "chalkMark" });
      expect(parts.find((p) => p.id === "weight-price")).toMatchObject({ shape: { kind: "ball" }, colour: "slate" });
    }
  });
  it("S101-AC1: Glum's hands sit low and in front (pockets); Giddy's arms are up", () => {
    expect(at("glum", "hand-left").y).toBeLessThan(at("giddy", "hand-left").y - CART_TOP - 0.5);
  });
  it("S101-AC2: Masked wears a mask, the worth pan sits in mist, and no mood prop is drawn", () => {
    const m = ids("masked");
    expect(m).toEqual(expect.arrayContaining(["mask", "mist-pan"]));
    for (const mood of ["cloud-1", "ball-1", "note-head-0"]) expect(m).not.toContain(mood);
    expect(at("masked", "mist-pan").distanceTo(at("masked", "scale-pan-worth"))).toBeLessThan(0.1);
  });
  it("S101-AC29: Asleep is shutters and a board; he is not drawn, and no mood prop", () => {
    const a = ids("asleep");
    expect(a).toEqual(expect.arrayContaining(["shutters-0", "back-soon-board"]));
    for (const p of ["head", "coat", "cloud-1", "ball-1", "note-head-0", "mask"]) expect(a).not.toContain(p);
  });
  it("S101-AC28: no towers draws the cart alone; a failed answer draws only a mist patch", () => {
    expect(ids("empty")).toContain("cart-body");
    expect(ids("empty")).not.toContain("head");
    expect(ids("unreachable")).toEqual(["mist-patch"]);
  });
  it("S101-AC1: ids are unique in every look", () => {
    for (const l of LOOKS) expect(new Set(ids(l)).size, l).toBe(ids(l).length);
  });
});
