// S319-AC5 and AC6: one world answer, with unknown and stale values, drawn in the yard and in the courtyard. Every fact
// is the same; the courtyard's towers and marks are twice the size. The walls' and ground's own stonework is no tower's.
import { act, createRoot, extend, type ReconcilerRoot } from "@react-three/fiber";
import { Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from "three";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Place } from "../../api/library";
import type { Followed } from "../../api/market";
import type { MarksLoad } from "../../api/marks";
import type { Why } from "../../api/whys";
import { colours } from "../../engine/look/gameTokens";
import type { TownSpots } from "../../engine/place/townSpots";
import { courtyardSpots } from "../../places/courtyard/plan";
import { yardSpots } from "../../places/practice-yard/plan";
import { knockCard } from "../knockLogic";
import { knockables, nearestKnockable } from "../knockables";
import { libraryShape } from "../libraryParts";
import { marketShape } from "../marketParts";
import { towerMarks } from "../markParts";
import { PATTERNS } from "../masonry";
import { inDrawScale } from "../towerLayout";
import { WALL_LOOKS } from "../towerLooks";
import { TownTowers } from "../TownTowers";
import { townView } from "../townView";
import { whyMarks } from "../whyMarks";
import { readyWith } from "../whysLogic";
import type { WorldLoad } from "../worldLoad";
import { PAVING, WALL_COURSES } from "./stonework";

const fact = (value: string | null, reason: string | null = null) => ({ value, reason, source: "made up", as_of: "2026-12-01" });
const tower = (id: string, size: string | null, wall: string | null) => ({ id, name: id, size: fact(size, size ? null : "price is older than 5 days"), wall: fact(wall, wall ? null : "nobody has read it") });
const load = {
  kind: "ready",
  world: {
    mode: "real",
    note: "",
    towers: [tower("a", "great", "basalt"), tower("b", "medium", "rotted"), tower("c", null, "brick"), tower("d", "small", null), tower("e", "tiny", "unsurveyed"), tower("f", "huge", "gold")],
  },
} as unknown as WorldLoad;
const why = (company: string, due: "six" | null) => ({ id: company, company, why: "made up", wrong_if: "made up", written_on: "2026-05-01", due }) as unknown as Why;
const whys = readyWith([why("a", "six"), why("c", null)]);
const returns = (tier: string) => ({ tier, good_years: null, years: null, hurdle: null, reason: null, year_end: null });
const marks = {
  kind: "ready",
  marks: {
    towers: [
      { id: "a", returns: returns("strong"), report: { published_on: "2026-11-20", new: true } },
      { id: "b", returns: returns("thin"), report: { published_on: "2025-03-01", new: false } },
      { id: "c", returns: returns("not_applicable"), report: null },
      { id: "d", returns: returns("mixed"), report: { published_on: "2026-11-25", new: true } },
    ],
  },
} as unknown as MarksLoad;

function town(spots: TownSpots) {
  const view = townView(load, spots.towers);
  const drawn = inDrawScale(view.layout.placed, spots.towers.scale);
  return { view, placed: view.layout.placed, drawn, scale: spots.towers.scale, why: whyMarks(drawn, whys), rings: towerMarks(drawn, marks) };
}
const yard = town(yardSpots);
const court = town(courtyardSpots);

describe("S319-AC5: every fact as before", () => {
  it("S319-AC5: the card says the same, whichever town the tower was placed in", () => {
    const answer = load.kind === "ready" ? load.world.towers : [];
    const cards = (t: typeof yard) => t.placed.map((p) => knockCard(answer.find((a) => a.id === p.id)!, false));
    expect(cards(court)).toEqual(cards(yard));
    expect(cards(court)).toHaveLength(6);
  });

  it("S319-AC5: card, size, wall and unknown marks are the answer's in both, and footprints are twice as large", () => {
    expect(court.placed).toHaveLength(yard.placed.length);
    yard.placed.forEach((y, i) => {
      const c = court.placed[i]!;
      const { x, z, side, ...facts } = y;
      expect(c).toMatchObject(facts);
      expect(c.side).toBe(2 * side);
      expect([c.x, c.z]).not.toEqual([x, z]);
    });
    expect(court.placed.map((t) => [t.sizeKnown, t.wallKnown])).toEqual([[true, true], [true, true], [false, true], [true, false], [true, false], [false, false]]);
    expect(court.view.line).toBe(yard.view.line);
    expect(court.view.towerCount).toBe(yard.view.towerCount);
  });

  it("S319-AC5: flag, seal, raven and ring are the same, each at the tower's own place", () => {
    const flags = (t: typeof yard) => t.why.map((m) => [m.id, m.kind, m.seal, m.y]);
    expect(flags(court)).toEqual(flags(yard));
    expect(court.why.map((m) => [m.id, m.kind, m.seal])).toContainEqual(["a", "flag", true]);
    court.why.forEach((m, i) => {
      // Twice the drawn place is the tower's own; the seal's front is twice as far out as the yard's.
      expect([2 * m.x, 2 * m.z]).toEqual([court.placed[i]!.x, court.placed[i]!.z]);
      expect(2 * (m.front - m.z)).toBeCloseTo(2 * (yard.why[i]!.front - yard.why[i]!.z), 9);
    });
    expect(court.rings.map((m) => [m.id, m.ring])).toEqual(yard.rings.map((m) => [m.id, m.ring]));
    court.rings.forEach((m, i) => {
      const y = yard.rings[i]!;
      expect(m.raven === null).toBe(y.raven === null);
      if (m.raven && y.raven) m.raven.forEach((v, k) => expect(v - [m.x, 0, m.z][k]!).toBeCloseTo(y.raven![k]! - [y.x, 0, y.z][k]!, 9));
    });
  });

  it("S319-AC5: unread whys and marks stay unread in the courtyard", () => {
    expect(whyMarks(court.drawn, { kind: "unread" })).toEqual([]);
    expect(whyMarks(court.drawn, { kind: "failed" })).toEqual([]);
    expect(towerMarks(court.drawn, { kind: "failed" }).map((m) => [m.ring, m.raven])).toEqual(court.drawn.map(() => ["posts", null]));
  });

  it("S319-AC5: the name plate answers within 2 m of the edge in both", () => {
    for (const t of [yard, court]) {
      const first = t.placed[0]!;
      const at = (gap: number) => nearestKnockable({ x: first.x, z: first.z + first.side / 2 + gap }, knockables([first]));
      expect(at(1.95)?.name).toBe("a");
      expect(at(2.05)).toBeNull();
    }
  });

  it("S319-AC5: the yard's own towers are not moved by the drawn scale", () => expect(yard.drawn).toBe(yard.placed));
});

describe("S319-AC6: helpers come along", () => {
  it("S319-AC6: stalls, boards, books and mist say the same at both places", () => {
    const followed = ["40", null].map((amount, i) => ({ id: `s${i}`, name: `s${i}`, held: false, price: { amount } }) as unknown as Followed);
    const companies = [["read", false], ["read", true], ["not_read", false]].map(([state, too_old], i) => ({ id: `p${i}`, name: `p${i}`, state, too_old }) as unknown as Place);
    const [y, c] = [yardSpots, courtyardSpots].map((s) => {
      const market = marketShape({ kind: "ready", followed }, s)!;
      const library = libraryShape({ kind: "ready", companies }, s.library)!;
      return { market: market.counts, mist: market.mist.length, library: library.counts, veils: library.veils!.length, solid: market.solid.length + library.solid.length };
    });
    expect(c).toEqual(y);
  });
});

describe("S319-AC5: towers and marks drawn twice as large", () => {
  extend({ Group, InstancedMesh, Mesh, MeshStandardMaterial });
  const canvas = { addEventListener() {}, removeEventListener() {}, style: {}, width: 10, height: 10 } as unknown as HTMLCanvasElement;
  const card = { domElement: canvas, shadowMap: {}, xr: { addEventListener() {}, removeEventListener() {} }, render() {}, setPixelRatio() {}, setSize() {}, dispose() {}, forceContextLoss() {}, renderLists: { dispose() {} } };
  let root: ReconcilerRoot<HTMLCanvasElement>;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    root = createRoot(canvas);
    root.configure({ gl: card as never, frameloop: "never", size: { width: 10, height: 10, top: 0, left: 0 }, dpr: 1 });
  });
  afterEach(async () => {
    await act(async () => root.unmount());
  });

  /** Each drawn thing's size, and where each instance stands, in the world. */
  async function drawn(t: typeof yard) {
    let scene!: Object3D;
    await act(async () => {
      scene = root.render(<TownTowers placed={t.placed} scale={t.scale} whyMarks={t.why} towerMarks={t.rings} shadows={false} />).getState().scene;
    });
    scene.updateMatrixWorld(true);
    const out: Array<{ scale: number; at: Vector3[] }> = [];
    scene.traverse((o) => {
      const mesh = o as InstancedMesh;
      if (!mesh.isMesh) return;
      const scale = new Vector3().setFromMatrixScale(mesh.matrixWorld).y;
      const at: Vector3[] = [];
      for (let i = 0; mesh.isInstancedMesh && i < mesh.count; i += 1) {
        const m = new Matrix4();
        mesh.getMatrixAt(i, m);
        at.push(new Vector3().setFromMatrixPosition(m.premultiply(mesh.matrixWorld)));
      }
      out.push({ scale, at });
    });
    return out;
  }

  it("S319-AC5: every batch and mesh is twice the yard's, about each tower's own place", async () => {
    const y = await drawn(yard);
    const c = await drawn(court);
    expect(c).toHaveLength(y.length);
    expect(c.length).toBeGreaterThan(8); // shafts, bases, crowns, scaffolds, mists, poles, cloths, seals, rings
    expect(c.map((m) => m.scale)).toEqual(y.map(() => 2));
    // The shafts: one per tower, standing on the tower's spot.
    c[0]!.at.forEach((p, i) => {
      expect(p.x).toBeCloseTo(court.placed[i]!.x, 4);
      expect(p.z).toBeCloseTo(court.placed[i]!.z, 4);
    });
    c[0]!.at.forEach((p, i) => expect(p.y).toBeCloseTo(2 * y[0]!.at[i]!.y, 6));
  });
});

describe("S319-AC2: the courtyard's stone is no company's wall", () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const bright = (hex: string) => rgb(hex).reduce((a, b) => a + b, 0);

  it("S319-AC2: its colour is warm, lighter than the yard's stone, and clear of every wall word's look", () => {
    const [r, g, b] = rgb(colours.courtStone);
    expect(r!).toBeGreaterThan(g!);
    expect(g!).toBeGreaterThan(b!);
    expect(bright(colours.courtStone)).toBeGreaterThan(bright(colours.yardStone));
    for (const look of [...Object.values(WALL_LOOKS), "wallUnsurveyed" as const]) {
      expect(Math.hypot(...rgb(colours[look]).map((v, i) => v - rgb(colours.courtStone)[i]!)), look).toBeGreaterThan(40);
    }
  });

  it("S319-AC2: its courses and the paving are no tower pattern's size, at one size or twice", () => {
    for (const laid of [WALL_COURSES, PAVING]) {
      for (const p of Object.values(PATTERNS)) {
        if (!p) continue;
        for (const s of [1, 2]) expect([p.length * s, p.course * s]).not.toEqual([laid.length, laid.course]);
      }
    }
  });
});
