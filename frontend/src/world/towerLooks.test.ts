import { describe, expect, it } from "vitest";
import { colours } from "../engine/look/gameTokens";
import { FOG_HEIGHT, SIZE_HEIGHTS, WALL_LOOKS, towerLook } from "./towerLooks";

const tower = (size: string | null, wall: string | null, reasons: { size?: string; wall?: string } = {}) => ({
  id: "PIPLEM",
  size: { value: size, reason: reasons.size ?? null },
  wall: { value: wall, reason: reasons.wall ?? null },
});

describe("tower looks", () => {
  it("S302-AC2: heights rise great, medium, small, tiny", () => {
    const h = (s: string) => towerLook(tower(s, "granite")).height;
    expect(h("great")).toBeGreaterThan(h("medium"));
    expect(h("medium")).toBeGreaterThan(h("small"));
    expect(h("small")).toBeGreaterThan(h("tiny"));
    expect(h("tiny")).toBeGreaterThan(0);
  });

  it("S302-AC2: equal size words give equal heights, whatever the wall", () => {
    for (const size of Object.keys(SIZE_HEIGHTS)) {
      const heights = ["basalt", "granite", "brick", "timber", "rotted", "not_applicable"].map(
        (w) => towerLook(tower(size, w)).height,
      );
      expect(new Set(heights).size).toBe(1);
    }
  });

  it("S313-AC4: every wall word and an unread wall have their own look and colour", () => {
    const looks = [...Object.values(WALL_LOOKS), "wallUnsurveyed" as const];
    expect(Object.keys(WALL_LOOKS).sort()).toEqual(["basalt", "brick", "granite", "not_applicable", "rotted", "timber"]);
    expect(new Set(looks).size).toBe(7);
    expect(new Set(looks.map((t) => colours[t])).size).toBe(7);
  });

  it("S313-AC4: rotted is far darker than brick, so colour-blind players still tell them apart", () => {
    expect(contrast(colours.wallBrick, colours.wallRotted)).toBeGreaterThanOrEqual(2);
  });

  it("S313-AC1: an unread wall is bare chalk at its size's height", () => {
    for (const wall of ["unsurveyed", "marble", "unknown", null]) {
      expect(towerLook(tower("great", wall, { wall: "no yearly report read yet" }))).toEqual({
        fog: true, sizeKnown: true, wallKnown: false, look: "wallUnsurveyed", height: 6, reason: "no yearly report read yet",
      });
    }
  });

  it("S313-AC2: an unknown size keeps its wall and stands 3 m, a height no size word uses", () => {
    expect(FOG_HEIGHT).toBe(3);
    expect(Object.values(SIZE_HEIGHTS)).not.toContain(FOG_HEIGHT);
    for (const size of ["unknown", "huge", null]) {
      expect(towerLook(tower(size, "granite", { size: "price is older than 5 days" }))).toEqual({
        fog: true, sizeKnown: false, wallKnown: true, look: "wallGranite", height: 3, reason: "price is older than 5 days",
      });
    }
  });

  it("S313-AC3: both unknown is bare chalk at 3 m, with both reasons", () => {
    expect(towerLook(tower(null, "unsurveyed", { size: "no price", wall: "no statement" }))).toEqual({
      fog: true, sizeKnown: false, wallKnown: false, look: "wallUnsurveyed", height: 3, reason: "no price; no statement",
    });
  });

  it("a known tower carries no fog and no reason", () => {
    expect(towerLook(tower("small", "timber"))).toEqual({ fog: false, sizeKnown: true, wallKnown: true, look: "wallTimber", height: 2.5, reason: null });
  });
});

/** WCAG contrast ratio between two six-digit hex colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
}
