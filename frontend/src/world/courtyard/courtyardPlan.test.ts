// S319-AC2, AC4, AC6 and AC9: the courtyard as data. The towers and helpers are not drawn here: their footprints come
// from the same functions the yard uses, fed the courtyard's spots.
import { describe, expect, it } from "vitest";
import { inView } from "../../engine/camera/inView";
import { newView } from "../../engine/camera/view";
import { MOVER_RADIUS } from "../../engine/move/mover";
import { reachFrom } from "../../engine/move/reach";
import { isFree, type Box, type Solid, type TurnedBox } from "../../engine/move/solids";
import { boxOf, footprintOf, type Spot, type TowerSpots } from "../../engine/place/townSpots";
import { bellShape } from "../bellParts";
import { cartBoxes } from "../cartParts";
import { libraryShape } from "../libraryParts";
import { marketShape } from "../marketParts";
import { towerLayout } from "../towerLayout";
import { peopleBoxes } from "../../places/practice-yard/people";
import { cornerTowers, courtyardPlan as plan, courtyardSolids, courtyardSpots as spots, RING_SIDE, wallPieces } from "../../places/courtyard/plan";

const polar = ({ x, z }: Spot) => ({ r: Math.hypot(x, z), a: (Math.atan2(Math.abs(x), z) * 180) / Math.PI });
const from = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** 32 companies with everything unknown, which draws the widest footprint. */
const unread = { value: null };
const towers32 = Array.from({ length: 32 }, (_, i) => ({ id: `c${i}`, name: `Company ${i}`, wall: unread, size: unread }));
const followed = Array.from({ length: 12 }, (_, i) => ({ id: `f${i}`, name: `Followed ${i}`, held: false, price: { amount: null } }));
const layout = () => towerLayout(towers32, spots.towers);
const market = () => marketShape({ kind: "ready", followed: followed as never }, spots)!;
const library = () => libraryShape({ kind: "ready", companies: [] }, spots.library)!;

type Pt = readonly [number, number];
const corners = (s: Solid): Pt[] => {
  if (!("kind" in s)) return [[s.minX, s.minZ], [s.maxX, s.minZ], [s.maxX, s.maxZ], [s.minX, s.maxZ]];
  if (s.kind === "disc") return Array.from({ length: 48 }, (_, i) => [s.x + s.r * Math.cos((i * Math.PI) / 24), s.z + s.r * Math.sin((i * Math.PI) / 24)] as const);
  if (s.kind === "turned") {
    const c = Math.cos(s.angle);
    const n = Math.sin(s.angle);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => {
      const x = (i! * s.w) / 2;
      const z = (k! * s.d) / 2;
      return [s.x + x * c + z * n, s.z - x * n + z * c] as const;
    });
  }
  return [];
};
/** Whether two convex outlines share ground; touching does not count. */
function overlap(a: Pt[], b: Pt[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i += 1) {
      const [p, q] = [poly[i]!, poly[(i + 1) % poly.length]!];
      const [nx, nz] = [q[1] - p[1], p[0] - q[0]];
      const span = (o: Pt[]) => o.map(([x, z]) => x * nx + z * nz);
      const [sa, sb] = [span(a), span(b)];
      if (Math.max(...sa) <= Math.min(...sb) + 1e-9 || Math.max(...sb) <= Math.min(...sa) + 1e-9) return false;
    }
  }
  return true;
}

describe("S319-AC2: Aladdin's walls", () => {
  it("S319-AC2: a 6 m wall of 29 turned pieces at radius 54, open only at the south", () => {
    const wall = wallPieces();
    expect(wall).toHaveLength(29);
    expect(plan.wall.height).toBe(6);
    for (const p of wall) {
      expect(Math.hypot(p.x, p.z)).toBeCloseTo(54, 2);
      expect(p.d).toBe(1.6);
      expect(p.w).toBeGreaterThan((2 * Math.PI * 54) / 32); // neighbours overlap: no crack
    }
    // Every way out along the ring is shut except in the southern opening.
    const inWall = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      const at = { x: 54 * Math.sin(a), z: 54 * Math.cos(a) };
      return wall.some((p: TurnedBox) => overlap(corners({ kind: "disc", x: at.x, z: at.z, r: 0.05 }), corners(p)));
    };
    for (let deg = 17; deg <= 343; deg += 0.5) expect(inWall(deg), `${deg} degrees`).toBe(true);
    for (let deg = -16; deg <= 16; deg += 0.5) expect(inWall(deg), `${deg} degrees`).toBe(false);
  });

  it("S319-AC2: four corner towers on the wall line, off the gate", () => {
    const c = cornerTowers();
    expect(c.map((t) => Math.round(polar(t).a))).toEqual([45, 135, 135, 45]);
    for (const t of c) {
      expect(Math.hypot(t.x, t.z)).toBeCloseTo(54, 2);
      expect(t.r).toBeCloseTo(3.312, 3);
    }
  });

  it("S319-AC2: the castle's centre is 25 m north, its south face at z -19", () => {
    expect(plan.castle.x).toBe(0);
    expect(plan.castle.z).toBeCloseTo(-25.33, 2);
    expect(plan.castle.z + plan.castle.d / 2).toBeCloseTo(-19, 6);
    expect(plan.cobbleRadius).toBe(46.5);
  });

  it("S319-AC2: he arrives 36 m south facing the castle, four towers or more in view at 1440 by 900", () => {
    expect(spots.arrival).toEqual({ x: 0, z: 36, heading: Math.PI });
    const seen = spots.towers.places.filter((p) => inView([{ x: p.x, y: 4, z: p.z }], spots.arrival, newView(1.6), 1.6));
    expect(seen.length).toBeGreaterThanOrEqual(4);
  });
});

describe("S319-AC4: where towers stand", () => {
  const at = spots.towers.places;
  const ring = (i: number) => polar(at[i]!);

  it("S319-AC4: 32 places, twice the yard's size", () => {
    expect(at).toHaveLength(32);
    expect((spots.towers as TowerSpots).scale).toBe(2);
  });

  it("S319-AC4: the first 18 are Aladdin's, in its order: eight at 42, six at 29, four at 17.5", () => {
    const want = [
      ...[92, 92, 114, 114, 136, 136, 158, 158].map((a) => [42, a]),
      ...[100, 100, 125, 125, 150, 150].map((a) => [29, a]),
      ...[88, 88, 130, 130].map((a) => [17.5, a]),
    ];
    want.forEach(([r, a], i) => {
      expect(ring(i).r, `tower ${i + 1}`).toBeCloseTo(r!, 2);
      expect(ring(i).a, `tower ${i + 1}`).toBeCloseTo(a!, 2);
      expect(Math.sign(at[i]!.x), `east first, tower ${i + 1}`).toBe(i % 2 === 0 ? 1 : -1);
    });
  });

  it("S319-AC4: the next 12 take the midpoints, outer first, from nearest the gate, east first", () => {
    const want = [
      ...[103, 103, 125, 125, 147, 147].map((a) => [42, a]),
      [29, 112.5], [29, 112.5], [34.5, 137.5], [34.5, 137.5],
      [17.5, 109], [17.5, 109],
      [42, 81], [42, 81],
    ];
    want.forEach(([r, a], k) => {
      const i = 18 + k;
      expect(ring(i).r, `tower ${i + 1}`).toBeCloseTo(r!, 2);
      expect(ring(i).a, `tower ${i + 1}`).toBeCloseTo(a!, 2);
      expect(Math.sign(at[i]!.x), `east first, tower ${i + 1}`).toBe(k % 2 === 0 ? 1 : -1);
    });
  });

  it("S319-AC4: no two towers' rings touch", () => {
    for (let i = 0; i < at.length; i += 1) {
      for (let k = i + 1; k < at.length; k += 1) {
        expect(Math.max(Math.abs(at[i]!.x - at[k]!.x), Math.abs(at[i]!.z - at[k]!.z)), `${i + 1} and ${k + 1}`).toBeGreaterThan(RING_SIDE);
      }
    }
  });

  it("S319-AC4: past 32 the rest are counted, not placed, and only the order decides a place", () => {
    const forty = Array.from({ length: 40 }, (_, i) => ({ id: `c${i}`, size: unread, wall: unread }));
    const out = towerLayout(forty, spots.towers);
    expect(out.placed).toHaveLength(32);
    expect(out.overflow).toBe(8);
    out.placed.forEach((p, i) => expect([p.x, p.z]).toEqual([at[i]!.x, at[i]!.z]));
    for (const n of [1, 18, 32]) expect(towerLayout(forty.slice(0, n), spots.towers).placed).toHaveLength(n);
  });
});

describe("S319-AC6: helpers come along", () => {
  it("S319-AC6: cart, bell and the four people stand within 15 m of him", () => {
    expect([spots.cart.x, spots.cart.z]).toEqual([2, 33]);
    expect([spots.bell.x, spots.bell.z]).toEqual([4.4, 29]);
    expect(spots.people.map((p) => [p.id, p.x, p.z])).toEqual([["guard", -1.9, 21.4], ["scout", 1.9, 21.4], ["oracle", -3, 31.3], ["partner", -4.9, 31.9]]);
    for (const s of [spots.cart, spots.bell, ...spots.people]) expect(from(s, spots.arrival)).toBeLessThanOrEqual(15);
  });

  it("S319-AC6: cart and both advisors are in view at arrival", () => {
    const view = newView(1.6);
    for (const s of [spots.cart, ...spots.people.filter((p) => p.id === "oracle" || p.id === "partner")]) {
      expect(inView([{ x: s.x, y: 1, z: s.z }], spots.arrival, view, 1.6)).toBe(true);
    }
  });

  it("S319-AC6: the marketplace stands within 10 m of 30 east and 21 south, stalls with it", () => {
    expect(from(spots.market, { x: 30, z: 21 })).toBeLessThanOrEqual(10);
    expect(spots.stalls).toMatchObject({ first: 26, step: -1.35, rows: [24.3, 19.8], perRow: 6 });
    expect(market().counts.stalls).toBe(12);
  });

  it("S319-AC6: the bookcase stands in front of the Hall of Records' place, facing the road", () => {
    expect(spots.library).toEqual({ x: 6.6, z: 92, w: 4.8, d: 1.8, quarter: 3 }); // quarter 3 faces west
    expect(footprintOf(spots.library)).toEqual({ x: 6.6, z: 92, w: 1.8, d: 4.8 });
  });
});

describe("S319-AC3: the end of the ground", () => {
  it("S319-AC3: he cannot stand past radius 104", () => {
    expect(isFree(0, plan.edge - MOVER_RADIUS - 0.1, MOVER_RADIUS, courtyardSolids)).toBe(true);
    expect(isFree(0, plan.edge + 1, MOVER_RADIUS, courtyardSolids)).toBe(false);
  });
});

/** The least distance between two convex outlines; 0 when they share ground. */
function gap(a: Pt[], b: Pt[]): number {
  if (overlap(a, b)) return 0;
  const toSide = ([x, z]: Pt, [px, pz]: Pt, [qx, qz]: Pt) => {
    const t = Math.max(0, Math.min(1, ((x - px) * (qx - px) + (z - pz) * (qz - pz)) / ((qx - px) ** 2 + (qz - pz) ** 2 || 1)));
    return Math.hypot(x - px - (qx - px) * t, z - pz - (qz - pz) * t);
  };
  const least = (p: Pt[], q: Pt[]) => Math.min(...p.flatMap((v) => q.map((from, i) => toSide(v, from, q[(i + 1) % q.length]!))));
  return Math.min(least(a, b), least(b, a));
}

describe("S314-AC10, S111-AC13: nobody and no bell is in the way in the courtyard", () => {
  it("S314-AC10, S111-AC13: the four people and the bell are at least 1 m from all that stands", () => {
    const standing: Solid[] = [
      ...courtyardSolids.filter((s) => !("kind" in s && s.kind === "edge")), // the wall, its towers and the castle
      ...layout().boxes,
      ...market().boxes,
      ...library().boxes,
      boxOf(spots.cart),
    ];
    const bell = bellShape(spots.bell).boxes;
    const people = peopleBoxes(spots.people, true);
    for (const [i, one] of [...people, ...bell].entries()) {
      for (const [k, other] of standing.entries()) expect(gap(corners(one), corners(other)), `${i} and ${k}`).toBeGreaterThanOrEqual(1);
    }
    for (const p of people) for (const b of bell) expect(gap(corners(p), corners(b))).toBeGreaterThanOrEqual(1);
  });
});

describe("S319-AC9: nothing in the way", () => {
  const helpers = (): Box[] => [
    boxOf(spots.cart),
    ...cartBoxes("gloomy" as never, spots.cart),
    ...bellShape(spots.bell).boxes,
    ...market().boxes,
    ...library().boxes,
    ...peopleBoxes(spots.people, true),
  ];
  const all = (): Solid[] => [...courtyardSolids, ...layout().boxes, ...helpers()];

  it("S319-AC9: no solid things overlap, the wall counting as one with its towers", () => {
    // The wall pieces and corner towers are the only turned and round things that always stand.
    const wallSet = new Set<Solid>(courtyardSolids.filter((s) => "kind" in s && s.kind !== "edge"));
    expect(wallSet.size).toBe(29 + 4);
    // Everything that stands: each tower, the castle, each helper; the cart with his own ground as one.
    const things: Solid[] = [
      ...courtyardSolids.filter((s) => !wallSet.has(s) && !("kind" in s && s.kind === "edge")),
      ...layout().boxes,
      boxOf(spots.cart),
      ...bellShape(spots.bell).boxes,
      ...market().boxes,
      ...library().boxes,
      ...peopleBoxes(spots.people, true),
    ];
    for (let i = 0; i < things.length; i += 1) {
      for (let k = i + 1; k < things.length; k += 1) expect(overlap(corners(things[i]!), corners(things[k]!)), `${i} and ${k}`).toBe(false);
      for (const w of wallSet) expect(overlap(corners(things[i]!), corners(w)), `${i} and the wall`).toBe(false);
    }
  });

  it("S319-AC9: he can walk from arrival to every tower, helper and the bookcase", () => {
    const reach = reachFrom(spots.arrival, all(), plan.edge);
    layout().placed.forEach((t, i) => expect(reach.near(t.x, t.z, t.side / 2 + MOVER_RADIUS + 1), `tower ${i + 1}`).toBe(true));
    for (const s of [spots.cart, spots.bell, spots.market]) expect(reach.near(s.x, s.z, s.w / 2 + 2)).toBe(true);
    for (const p of spots.people) expect(reach.near(p.x, p.z, 1.5), p.id).toBe(true);
    expect(reach.near(spots.library.x - 2, spots.library.z, 1), "before the shelf").toBe(true);
    expect(reach.near(0, plan.road.to, 1), "the road's end").toBe(true);
    expect(reach.near(-70, 0, 1), "outside the wall").toBe(true);
    expect(reach.near(0, plan.edge + 3, 2), "past the edge").toBe(false);
  }, 60_000);
});
