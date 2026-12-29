// S314: four people in the yard: where they stand, checked against the whole yard plan.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { inView } from "../engine/camera/inView";
import { newView } from "../engine/camera/view";
import { glbJson, glbTopNodes, glbTriangles } from "../engine/assets/glbJson";
import { MODEL_FILES } from "../engine/assets/modelFiles";
import type { Box } from "../engine/move/mover";
import { dressingBoxes, GROUND_SCATTER, SPAWN_CLEAR } from "../places/practice-yard/dressing";
import { ADVISORS, PEOPLE, peopleBoxes } from "../places/practice-yard/people";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { CAPACITY, towerLayout } from "./towerLayout";
import { PATH } from "./yardLook";

const rect = (c: { x: number; z: number; w: number; d: number }): Box => ({ minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 });
const gap = (a: Box, b: Box) => Math.hypot(Math.max(b.minX - a.maxX, a.minX - b.maxX, 0), Math.max(b.minZ - a.maxZ, a.minZ - b.maxZ, 0));
const by = (id: string) => PEOPLE.find((p) => p.id === id)!;

/** Every solid thing and bare ground of the fullest yard. */
function obstacles(): [string, Box][] {
  const towers = towerLayout(Array.from({ length: CAPACITY }, (_, i) => ({ id: `t${i}`, size: { value: null }, wall: { value: "unsurveyed" } })));
  const s = yardPlan.marketStalls;
  const stalls = s.rows.flatMap((z) => Array.from({ length: s.perRow }, (_, i) => rect({ x: s.first + s.step * i, z, w: s.w, d: s.d })));
  expect(stalls).toHaveLength(12);
  expect(towers.boxes).toHaveLength(32);
  const named = (name: string, boxes: readonly Box[]) => boxes.map((b, i): [string, Box] => [`${name} ${i}`, b]);
  return [
    ...named("yard box or wall", yardBoxes(yardPlan)),
    ...named("tower", towers.boxes),
    ...named("stall", stalls),
    ...named("solid dressing", dressingBoxes()),
    ["cart", rect(yardPlan.cart)],
    ["marketplace", rect(yardPlan.market)],
    ["library", rect(yardPlan.library)],
  ];
}

describe("S314-AC9: four people stand", () => {
  it("S314-AC9: a guard, a scout, the Oracle and the Partner, in the plan's places", () => {
    expect(PEOPLE.map((p) => [p.id, p.x, p.z])).toEqual([
      ["guard", -1.9, -4.6],
      ["scout", 1.9, -4.6],
      ["oracle", -3, 5.3],
      ["partner", -4.9, 5.9],
    ]);
    expect(ADVISORS).toEqual(["oracle", "partner"]);
    for (const p of PEOPLE) expect(Number.isFinite(p.turn)).toBe(true);
    expect(Object.isFrozen(PEOPLE)).toBe(true);
    for (const p of PEOPLE) expect(Object.isFrozen(p)).toBe(true);
  });

  it("S314-AC9: the places read no world answer, so they are the same in both towns", () => {
    const src = readFileSync(resolve(__dirname, "../places/practice-yard/people.ts"), "utf8");
    expect([...src.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1])).toEqual(["../../engine/move/mover"]);
  });

  it("S314-AC9: the file holds exactly the four, still, with their colours in the corners", () => {
    const j = glbJson(MODEL_FILES.people.file);
    expect(glbTopNodes(j)).toEqual(PEOPLE.map((p) => p.id));
    expect([j.skins, j.animations, j.images]).toEqual([undefined, undefined, undefined]);
    for (const m of j.meshes ?? []) for (const p of m.primitives) expect(Object.keys(p.attributes).sort()).toEqual(["COLOR_0", "NORMAL", "POSITION"]);
    expect(glbTriangles(j)).toBeLessThanOrEqual(4 * 1200);
  });

  const seen = (id: string, aspect: number) => {
    const p = by(id);
    return inView([{ x: p.x, y: 0, z: p.z }, { x: p.x, y: 1.6, z: p.z }], yardPlan.spawn, newView(aspect), aspect);
  };
  it("S314-AC9: both advisors are in the first view on a desktop", () => {
    for (const id of ADVISORS) expect(seen(id, 1440 / 900), id).toBe(true);
  });
  it("S314-AC9: at least one advisor is in the first view on a 390 x 844 phone", () => {
    expect(ADVISORS.filter((id) => seen(id, 390 / 844)).length).toBeGreaterThanOrEqual(1);
  });
});

describe("S314-AC10: nobody is in the way", () => {
  it("S314-AC10: each footprint is a 0.8 m square", () => {
    expect(peopleBoxes(PEOPLE, true)).toEqual(PEOPLE.map((p) => rect({ x: p.x, z: p.z, w: 0.8, d: 0.8 })));
  });

  it("S314-AC10: at least 1 m clear of every tower place, building, stall, solid piece, the cart and the wall", () => {
    const all = obstacles();
    peopleBoxes(PEOPLE, true).forEach((b, i) => {
      for (const [what, o] of all) expect(gap(b, o), `${PEOPLE[i].id} to ${what}`).toBeGreaterThanOrEqual(1);
    });
  });

  it("S314-AC10: at least 1 m from each other", () => {
    const boxes = peopleBoxes(PEOPLE, true);
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(gap(a, b)).toBeGreaterThanOrEqual(1)));
  });

  it("S314-AC10: clear of the path's walking width and of the start", () => {
    for (const b of peopleBoxes(PEOPLE, true)) {
      const inner = b.minX > 0 ? b.minX : -b.maxX;
      expect(inner).toBeGreaterThan(PATH.halfWidth + PATH.edge);
      expect(gap(b, { minX: 0, maxX: 0, minZ: yardPlan.spawn.z, maxZ: yardPlan.spawn.z })).toBeGreaterThanOrEqual(SPAWN_CLEAR - 0.5);
    }
  });

  it("S314-AC10: no grass tuft stands where they stand", () => {
    expect(GROUND_SCATTER.length).toBeGreaterThan(100);
    for (const b of peopleBoxes(PEOPLE, true)) for (const t of GROUND_SCATTER) expect(gap(b, { minX: t.x, maxX: t.x, minZ: t.z, maxZ: t.z }), `${t.node} at ${t.x}, ${t.z}`).toBeGreaterThanOrEqual(0.4);
  });
});

describe("S314-AC5: the file fails", () => {
  it("S314-AC5: no figures drawn, no obstacle", () => {
    expect(peopleBoxes(PEOPLE, false)).toEqual([]);
  });
});
