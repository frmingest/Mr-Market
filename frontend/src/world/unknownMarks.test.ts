// The shapes that say "nobody knows yet": the scaffold, the foot mist and the cloud (S313-AC1, S313-AC2).
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { mistGeometry, scaffoldGeometry } from "./Towers";
import { CLOUD, FOOT_MIST, MIST_ALPHA, PLINTH } from "./towerShape";
import { FOG_FOOTPRINT } from "./towerLayout";

const box = (g: BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox!;
};
const alphas = (g: BufferGeometry): Set<number> => {
  const c = g.getAttribute("color");
  return new Set(Array.from({ length: c.count }, (_, i) => Math.round(c.getW(i) * 100) / 100));
};

describe("the marks of an unknown", () => {
  it("S313-AC1: the scaffold stands on the ground, reaches past the top and stays in the footprint", () => {
    const b = box(scaffoldGeometry()); // one metre is the tower's height: the batch scales it
    expect(b.min.y).toBeCloseTo(0, 6);
    expect(b.max.y).toBeGreaterThan(1);
    expect(b.max.y).toBeLessThanOrEqual(1.2);
    for (const side of [-b.min.x, b.max.x, -b.min.z, b.max.z]) expect(side).toBeLessThanOrEqual(FOG_FOOTPRINT / 2 + 1e-6);
  });

  it("S313-AC1: the foot mist rises from the ground past the plinth, and is see-through", () => {
    const g = mistGeometry(FOOT_MIST, MIST_ALPHA.foot);
    const b = box(g);
    expect(b.min.y).toBeLessThanOrEqual(0.05);
    expect(b.max.y).toBeGreaterThan(PLINTH.height * 2);
    expect(b.max.y).toBeLessThan(1);
    expect(alphas(g)).toEqual(new Set([MIST_ALPHA.foot]));
    expect(MIST_ALPHA.foot).toBeLessThan(1);
  });

  it("S313-AC2: neighbouring clouds do not touch, and a cloud is see-through", () => {
    const g = mistGeometry(CLOUD, MIST_ALPHA.cloud);
    const b = box(g);
    expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThan(1.3); // towers stand 2.8 m apart
    expect(alphas(g)).toEqual(new Set([MIST_ALPHA.cloud]));
  });
});
