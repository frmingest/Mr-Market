// S111-AC10: the yard's four walls are one piece, so the rain has room under the draw cap.
import { BoxGeometry } from "three";
import { describe, expect, it } from "vitest";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { wallsGeometry } from "./wallsGeometry";

const walls = yardBoxes(yardPlan).slice(-4);
const H = yardPlan.wall.height;

describe("S111-AC10: the walls are one draw", () => {
  it("S111-AC10: every corner of the four boxes, where each stood, and nothing more", () => {
    const g = wallsGeometry(walls, H);
    const points = (geometry: BoxGeometry | typeof g) => {
      const p = geometry.getAttribute("position");
      const n = geometry.getAttribute("normal");
      return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)].map((v) => v.toFixed(4)).join(" "));
    };
    const separate = walls.flatMap((b) => points(new BoxGeometry(b.maxX - b.minX, H, b.maxZ - b.minZ).translate((b.minX + b.maxX) / 2, H / 2, (b.minZ + b.maxZ) / 2) as BoxGeometry));
    expect(points(g).sort()).toEqual(separate.sort());
    expect(g.index!.count / 3).toBe(48);
    expect(g.groups).toEqual([]); // one material, one draw
  });
});
