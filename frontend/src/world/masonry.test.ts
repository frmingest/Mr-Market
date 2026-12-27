import { Color } from "three";
import { describe, expect, it } from "vitest";
import { colours } from "../engine/look/gameTokens";
import { MASONRY_GLSL, masonryOf, type Pattern, PATTERNS, shadeAt, showing, WINDOW, WINDOW_BOUNDS, windowAt, windowRows } from "./masonry";
import { layMasonry } from "./masonryMaterial";
import { crownGeometry } from "./Towers";
import { FOG_HEIGHT, SIZE_HEIGHTS, towerLook, type TowerLookToken, WALL_LOOKS } from "./towerLooks";
import { keepParts } from "./towerShape";

const KNOWN = Object.values(WALL_LOOKS);
const LOOKS: readonly TowerLookToken[] = [...KNOWN, "wallUnsurveyed"];
const facts = (size: string | null, wall: string | null) => towerLook({ id: "a", size: { value: size }, wall: { value: wall } });

/** The shares of a wall 1.36 m wide and 4 m tall, every 2 cm, as a near camera sees them. */
const wall = (look: TowerLookToken, dot = 0.002): number[] => {
  const out: number[] = [];
  for (let u = -0.67; u < 0.68; u += 0.02) for (let v = 0.21; v < 4; v += 0.02) out.push(shadeAt(look, u, v, dot));
  return out;
};
const mean = (n: readonly number[]) => n.reduce((a, b) => a + b, 0) / n.length;

describe("S317 what the towers are built of", () => {
  it("S317-AC1: each wall word has its own pattern", () => {
    const rows = KNOWN.map((l) => JSON.stringify(PATTERNS[l]));
    expect(new Set(rows).size).toBe(6);
    expect(new Set(KNOWN.map((l) => wall(l).join())).size).toBe(6);
    const size = (l: TowerLookToken) => (PATTERNS[l] as Pattern).length * (PATTERNS[l] as Pattern).course;
    expect(size("wallBasalt")).toBeGreaterThan(size("wallGranite"));
    expect(size("wallGranite")).toBeGreaterThan(size("wallBrick"));
    expect(KNOWN.filter((l) => PATTERNS[l]!.upright)).toEqual(["wallTimber", "wallRotted"]);
    for (const l of ["wallBasalt", "wallBrick"] as const) expect(PATTERNS[l]!.shade, `${l}: pale joints`).toBeGreaterThan(1);
    for (const l of ["wallGranite", "wallTimber", "wallRotted"] as const) expect(PATTERNS[l]!.shade, `${l}: dark joints`).toBeLessThan(1);
  });

  it("S317-AC2: an unread wall is bare", () => {
    for (const word of [null, "unsurveyed", "made_up"]) {
      const t = facts("great", word);
      expect(t.look).toBe("wallUnsurveyed");
      expect(masonryOf(t)).toEqual({ row: LOOKS.indexOf("wallUnsurveyed"), windows: 0 });
    }
    expect(new Set(wall("wallUnsurveyed"))).toEqual(new Set([1]));
  });

  it("S317-AC3: windows follow the height alone", () => {
    expect(Object.entries(SIZE_HEIGHTS).map(([s, h]) => [s, windowRows(h)])).toEqual([["great", 4], ["medium", 2], ["small", 1], ["tiny", 0]]);
    expect(windowRows(FOG_HEIGHT)).toBe(1);
    expect(windowRows(Number.NaN)).toBe(0);
    for (const word of Object.keys(WALL_LOOKS)) {
      for (const size of [...Object.keys(SIZE_HEIGHTS), null]) {
        const t = facts(size, word);
        const { windows } = masonryOf(t);
        expect(windows, `${size} ${word}`).toBe(windowRows(t.height));
        for (let n = 0; n < windows; n += 1) {
          const y = WINDOW.first + n * WINDOW.step;
          expect(y - WINDOW.frame[1]).toBeGreaterThan(WINDOW_BOUNDS.over);
          expect(y + WINDOW.frame[1]).toBeLessThanOrEqual(keepParts(t).band.bottom - WINDOW.clear + 1e-9);
          expect(windowAt(windows, 0, y, 0.002)).toEqual({ frame: 1, slit: 1 });
          expect(windowAt(windows, 0.1, y, 0.002)).toEqual({ frame: 1, slit: 0 });
          expect(windowAt(windows, 0.2, y, 0.002)).toEqual({ frame: 0, slit: 0 });
        }
        expect(windowAt(windows, 0, WINDOW.first + windows * WINDOW.step, 0.002), "none above the last").toEqual({ frame: 0, slit: 0 });
      }
    }
    expect(WINDOW.frame[0]).toBeLessThan(WINDOW_BOUNDS.side);
    expect(windowAt(4, 0, 0.5, 0.002).frame, "none by the door").toBe(0);
  });

  it("S317-AC4: a weak wall looks weak", () => {
    const dark = (l: TowerLookToken) => wall(l).filter((s) => s < 0.45).length / wall(l).length;
    expect(dark("wallRotted"), "rotted has dark gaps").toBeGreaterThan(0.15);
    for (const l of KNOWN.filter((k) => k !== "wallRotted")) expect(dark(l), l).toBeLessThan(0.02);
    expect(PATTERNS.wallTimber).toMatchObject({ gaps: 0, wander: 0 });
    expect(PATTERNS.wallRotted!.wander).toBeGreaterThan(0);
  });

  it("S317-AC4: the average colours of any two walls stay at least half the smallest difference before", () => {
    const pairs = LOOKS.flatMap((a, i) => LOOKS.slice(i + 1).map((b) => [a, b] as const));
    const apart = (a: Color, b: Color) => {
      const [p, q] = [a.clone().convertLinearToSRGB(), b.clone().convertLinearToSRGB()];
      return Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b);
    };
    const plain = (l: TowerLookToken) => new Color(colours[l]);
    const drawn = (l: TowerLookToken) => plain(l).multiplyScalar(mean(wall(l)));
    const before = Math.min(...pairs.map(([a, b]) => apart(plain(a), plain(b))));
    for (const [a, b] of pairs) expect(apart(drawn(a), drawn(b)), `${a} and ${b}`).toBeGreaterThanOrEqual(before / 2);
  });

  it("S317-AC5: joints fade before they shimmer", () => {
    expect([showing(0.02, 0.04), showing(0.02, 0.05)]).toEqual([0, 0]); // half a dot or less
    expect(showing(0.02, 0.005)).toBe(1);
    let last = 1;
    for (let dot = 0.001; dot < 1; dot *= 1.2) {
      const s = showing(0.02, dot);
      expect(s).toBeLessThanOrEqual(last);
      last = s;
    }
    for (const l of LOOKS) expect(new Set(wall(l, 1)), `${l} from far off is its own colour`).toEqual(new Set([1]));
    expect(windowAt(4, 0, WINDOW.first, 1)).toEqual({ frame: 0, slit: 0 });
  });

  it("S317-AC7: a changed word changes the pattern, in place", () => {
    const rows = ["basalt", "granite", "brick", "timber", "rotted", "not_applicable", null].map((w) => masonryOf(facts("medium", w)));
    expect(new Set(rows.map((r) => r.row)).size).toBe(7);
    expect(rows.map((r) => r.windows)).toEqual([2, 2, 2, 2, 2, 2, 0]);
  });

  it("S317-AC1: the shader is laid on the material's own, and a leaning crown keeps its unturned axes", () => {
    const shader = { uniforms: {}, vertexShader: "#include <common>\n#include <begin_vertex>", fragmentShader: "#include <common>\n#include <color_fragment>" };
    layMasonry(shader as never);
    expect(shader.fragmentShader).toContain(MASONRY_GLSL);
    expect(shader.fragmentShader).toContain("shadeAt(int(");
    expect(shader.vertexShader).toContain("vMasonry = masonry");
    expect(Object.keys(shader.uniforms)).toEqual(["windowFrame", "windowSlit", "windowLamp", "windowGlow"]);
    const g = crownGeometry("broken");
    const facing = g.getAttribute("ownFacing");
    for (let i = 0; i < facing.count; i += 1) expect(Math.max(Math.abs(facing.getX(i)), Math.abs(facing.getY(i)), Math.abs(facing.getZ(i)))).toBe(1);
    expect(g.getAttribute("ownPlace").getY(0)).not.toBeCloseTo(g.getAttribute("position").getY(0), 3);
    g.dispose();
  });
});
