import { describe, expect, it } from "vitest";
import { beamTurn, cartParts, CART_TOP } from "./cartParts";

const ids = (look: Parameters<typeof cartParts>[0]) => cartParts(look).map((p) => p.id);
const at = (look: Parameters<typeof cartParts>[0], id: string) => cartParts(look).find((p) => p.id === id)!.at;
const LOOKS = ["gloomy", "glum", "cheery", "giddy", "masked", "asleep", "empty", "unreachable"] as const;

describe("cartParts", () => {
  it("S101-AC1: each mood draws him with the cart and the spec's prop", () => {
    expect(ids("gloomy")).toEqual(expect.arrayContaining(["cart-body", "head", "cloud-1"]));
    expect(ids("glum")).toEqual(expect.arrayContaining(["cart-body", "head", "arm-left"]));
    expect(ids("cheery")).toEqual(expect.arrayContaining(["note-head"]));
    expect(ids("giddy")).toEqual(expect.arrayContaining(["ball-1", "ball-2", "ball-3"]));
  });
  it("S101-AC1: Giddy stands on the cart; the others stand beside it", () => {
    expect(at("giddy", "leg-left")[1]).toBeGreaterThan(CART_TOP);
    for (const m of ["gloomy", "glum", "cheery"] as const) expect(at(m, "leg-left")[1]).toBeLessThan(CART_TOP);
  });
  it("S101-AC1: Gloomy slumps: his head sits lower and further forward than Cheery's", () => {
    const g = at("gloomy", "head");
    const c = at("cheery", "head");
    expect(g[1]).toBeLessThan(c[1]);
    expect(g[2]).toBeGreaterThan(c[2]);
  });
  it("S101-AC1: Gloomy and Glum tip the scale to worth, Cheery and Giddy to price", () => {
    for (const m of ["gloomy", "glum"] as const) expect(at(m, "scale-pan-worth")[1]).toBeLessThan(at(m, "scale-pan-price")[1]);
    for (const m of ["cheery", "giddy"] as const) expect(at(m, "scale-pan-price")[1]).toBeLessThan(at(m, "scale-pan-worth")[1]);
    expect(beamTurn("level")).toBe(0);
  });
  it("S101-AC1: Glum's hands sit low and in front (pockets); Giddy's arms are up", () => {
    expect(at("glum", "arm-left")[1]).toBeLessThan(at("giddy", "arm-left")[1] - 0.5);
  });
  it("S101-AC2: Masked wears a mask, the worth pan sits in mist, and no mood prop is drawn", () => {
    const m = ids("masked");
    expect(m).toEqual(expect.arrayContaining(["mask", "mist-pan"]));
    for (const mood of ["cloud-1", "ball-1", "note-head"]) expect(m).not.toContain(mood);
    expect(at("masked", "mist-pan")).toEqual(at("masked", "scale-pan-worth"));
    expect(at("masked", "scale-pan-worth")[1]).toBeCloseTo(at("masked", "scale-pan-price")[1], 6);
  });
  it("S101-AC29: Asleep is shutters and a board; he is not drawn, and no mood prop", () => {
    const a = ids("asleep");
    expect(a).toEqual(expect.arrayContaining(["shutters", "back-soon-board"]));
    for (const p of ["head", "body", "cloud-1", "ball-1", "note-head", "mask"]) expect(a).not.toContain(p);
  });
  it("S101-AC28: no towers draws the cart alone; a failed answer draws only a mist patch", () => {
    expect(ids("empty")).toContain("cart-body");
    expect(ids("empty")).not.toContain("head");
    expect(cartParts("unreachable").map((p) => p.id)).toEqual(["mist-patch"]);
  });
  it("S101-AC1: seven materials at most, so the batch joins the cart into a few draws (the e2e scene test counts them)", () => {
    for (const l of LOOKS) expect(new Set(cartParts(l).map((p) => p.material)).size, l).toBeLessThanOrEqual(7);
  });
  it("S101-AC1: every part has a real size and place; ids are unique", () => {
    for (const l of LOOKS) {
      const parts = cartParts(l);
      expect(new Set(parts.map((p) => p.id)).size).toBe(parts.length);
      for (const p of parts) for (const n of [...p.size, ...p.at, ...p.turn]) expect(Number.isFinite(n), `${l} ${p.id}`).toBe(true);
      for (const p of parts) expect(p.size[0], `${l} ${p.id}`).toBeGreaterThan(0);
    }
  });
});
