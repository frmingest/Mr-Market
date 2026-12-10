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

  it("S302-AC3: every known wall word has its own look, no two alike", () => {
    const looks = Object.values(WALL_LOOKS);
    expect(Object.keys(WALL_LOOKS).sort()).toEqual(
      ["basalt", "brick", "granite", "not_applicable", "rotted", "timber"].sort(),
    );
    expect(new Set(looks).size).toBe(looks.length);
    expect(looks).not.toContain("fog");
  });

  it("S302-AC3: the seven look colours are distinct tokens", () => {
    const hexes = [...Object.values(WALL_LOOKS), "fog" as const].map((t) => colours[t]);
    expect(new Set(hexes).size).toBe(7);
  });

  it("S302-AC3: rotted is far darker than brick, so colour-blind players still tell them apart", () => {
    expect(contrast(colours.wallBrick, colours.wallRotted)).toBeGreaterThanOrEqual(2);
  });

  it("S302-AC4: fog stands out from the ground and from every wall look", () => {
    expect(contrast(colours.fog, colours.ground)).toBeGreaterThanOrEqual(1.5);
    for (const t of Object.values(WALL_LOOKS)) expect(contrast(colours.fog, colours[t])).toBeGreaterThanOrEqual(1.5);
  });

  it("S302-AC4: an unknown size is fog at 3 m, never tiny or the shortest step", () => {
    const look = towerLook(tower(null, "granite", { size: "no price" }));
    expect(look.fog).toBe(true);
    expect(look.look).toBe("fog");
    expect(look.height).toBe(FOG_HEIGHT);
    expect(FOG_HEIGHT).toBe(3);
    expect(FOG_HEIGHT).toBeGreaterThan(SIZE_HEIGHTS.tiny);
    expect(FOG_HEIGHT).toBeGreaterThan(Math.min(...Object.values(SIZE_HEIGHTS)));
    expect(look.reason).toBe("no price");
  });

  it("S302-AC4: the word unknown is fog too", () => {
    expect(towerLook(tower("unknown", "brick", { size: "too few prices" })).fog).toBe(true);
  });

  it("S302-AC4: an unsurveyed wall is fog, even with a known size", () => {
    const look = towerLook(tower("great", "unsurveyed", { wall: "sector not stored" }));
    expect(look).toMatchObject({ fog: true, look: "fog", height: FOG_HEIGHT, reason: "sector not stored" });
  });

  it("S302-AC4: a stale-reason tower is fog with the stale reason", () => {
    const look = towerLook(tower(null, "brick", { size: "price is 9 days old (stale)" }));
    expect(look.fog).toBe(true);
    expect(look.reason).toBe("price is 9 days old (stale)");
  });

  it("S302-AC4: a word the browser does not know is fog, never a guess", () => {
    expect(towerLook(tower("huge", "brick", { size: "?" })).fog).toBe(true);
    expect(towerLook(tower("great", "marble", { wall: "?" })).fog).toBe(true);
    expect(towerLook(tower("great", null, { wall: "no statement" })).fog).toBe(true);
  });

  it("S302-AC4: both unknown names both reasons", () => {
    const look = towerLook(tower(null, "unsurveyed", { size: "no price", wall: "no statement" }));
    expect(look.reason).toBe("no price; no statement");
  });

  it("a known tower carries no fog reason", () => {
    expect(towerLook(tower("small", "timber"))).toEqual({ fog: false, look: "wallTimber", height: 2.5, reason: null });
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
