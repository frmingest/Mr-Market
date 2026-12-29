// The library in the yard: a place for each company held, what each says, where it stands and what it costs (S110-AC2).
import { describe, expect, it } from "vitest";
import { fetchLibrary, type Place } from "../api/library";
import { advanceMover, newMover, type Box } from "../engine/move/mover";
import { boxOf, footprintOf } from "../engine/place/townSpots";
import { dressingBoxes, GROUND_SCATTER, PATH_CLEAR, SPAWN_CLEAR } from "../places/practice-yard/dressing";
import { yardPlan, yardSpots } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { knockables, nearestKnockable, townThings } from "./knockables";
import { joinShapes, type LibraryLoad, libraryShape, placeBooks, SHELF_PLACES } from "./libraryParts";
import { marketShape } from "./marketParts";
import { looksIn } from "./useNear";
import { towerLayout } from "./towerLayout";
import { mistPieces, solidGeometry } from "./YardBuildings";

const { market: MARKET, library: LIBRARY } = townThings(yardSpots);

const place = (id: string, state: Place["state"], too_old = false): Place => ({ id, name: `Company ${id}`, state, year: state === "read" ? 2025 : null, too_old, newer_refused: false });
const ready = (...companies: Place[]): LibraryLoad => ({ kind: "ready", companies });
const many = (n: number, state: Place["state"] = "read", old = false) => ready(...Array.from({ length: n }, (_, i) => place(`c${i}`, state, old)));
const overlap = (a: Box, b: Box) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
const triangles = (s: NonNullable<ReturnType<typeof libraryShape>>) => {
  const mist = mistPieces(s);
  return solidGeometry(s.solid)!.getAttribute("position").count / 3 + (mist ? mist.getIndex()!.count / 3 : 0);
};

describe("the library's shelves", () => {
  it("S110-AC2: a book, a misty book or a gap per company", () => {
    for (const n of [0, 1, 32]) expect(libraryShape(many(n), yardSpots.library)!.counts).toEqual({ places: n, books: n });
    expect(libraryShape(many(33), yardSpots.library)!.counts).toEqual({ places: 32, books: 32 }); // the panel lists the rest
    expect(SHELF_PLACES).toBe(32);
    const bare = libraryShape(ready(), yardSpots.library)!;
    const s = libraryShape(ready(place("a", "read"), place("b", "not_read"), place("c", "read", true), place("d", "refused"), place("e", "fund"), place("f", "not_oslo"), place("g", "exchange_unknown")), yardSpots.library)!;
    expect(s.counts).toEqual({ places: 7, books: 2 });
    expect(s.veils).toHaveLength(6); // every place but the first
    expect(s.solid.length - bare.solid.length).toBe(4); // two books of two parts
    expect(bare.veils).toEqual([]);
    const odd = libraryShape(ready(place("x", "some_new_state" as Place["state"], true)), yardSpots.library)!; // a state this page does not know is not a book
    expect(odd.counts).toEqual({ places: 1, books: 0 });
    expect(odd.veils).toHaveLength(1);
  });
  it("S110-AC2: no answer is mist and no book, never bare clear shelves", () => {
    for (const kind of ["unread", "failed"] as const) {
      const s = libraryShape({ kind }, yardSpots.library)!;
      expect(s.counts).toEqual({ places: 0, books: 0 });
      expect(s.veils!.length).toBeGreaterThan(0);
      expect(s.solid).toEqual(libraryShape(ready(), yardSpots.library)!.solid);
    }
  });
  it("S110-AC2: places stand in the answer's order, the top shelf first, and every book looks the same", () => {
    const placed = placeBooks(Array.from({ length: 32 }, (_, i) => place(`c${i}`, "read")), yardSpots.library);
    expect(placed.map((p) => p.id)).toEqual(Array.from({ length: 32 }, (_, i) => `c${i}`));
    for (let i = 1; i < 32; i += 1) {
      const [a, b] = [placed[i - 1]!, placed[i]!];
      if (i % 8 === 0) expect(b.y).toBeLessThan(a.y);
      else expect(b.x).toBeGreaterThan(a.x);
    }
    const book = (p: Place) => libraryShape(ready(p), yardSpots.library)!.solid;
    expect(book({ ...place("a", "read"), year: 2019 })).toEqual(book({ ...place("z", "read"), year: 2025, newer_refused: true }));
  });
  it("S110-AC8: only the real town has a library", () => {
    expect(libraryShape({ kind: "off" }, yardSpots.library)).toBeNull();
    expect(knockables([])).toEqual([]);
    expect(joinShapes([null, null])).toBeNull();
  });
  it("S110-AC2: a bad or failed answer is a failure, never nothing read", async () => {
    const give = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
    expect(await fetchLibrary(give(200, { companies: [place("a", "read")] }))).toEqual({ kind: "ok", companies: [place("a", "read")] });
    for (const bad of [give(500, {}), give(401, {}), give(200, {}), give(200, null), give(200, { companies: [{ id: "a" }] })]) expect(await fetchLibrary(bad)).toEqual({ kind: "failed" });
    expect(await fetchLibrary((async () => Promise.reject(new Error("offline"))) as typeof fetch)).toEqual({ kind: "failed" });
  });
});

describe("the library's place", () => {
  const full = libraryShape(many(32, "read", true), yardSpots.library)!;
  it("S110-AC2: it is clear of the walls, boxes, dressing, cart, path, spawn, marketplace and 32 towers", () => {
    const c = yardPlan.cart;
    const cart = { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 };
    const towers = towerLayout(Array.from({ length: 32 }, (_, i) => ({ id: `t${i}`, size: { value: null }, wall: { value: "unsurveyed" } }))).boxes;
    const market = marketShape({ kind: "ready", followed: [] }, yardSpots)!.boxes;
    const ground = full.solid.map((p): Box => ({ minX: p.at[0] - p.size[0] / 2, maxX: p.at[0] + p.size[0] / 2, minZ: p.at[2] - p.size[2] / 2, maxZ: p.at[2] + p.size[2] / 2 }));
    for (const b of [...full.boxes, ...ground]) {
      for (const o of [...yardBoxes(yardPlan), ...dressingBoxes(), cart, ...towers, ...market]) expect(overlap(b, o), JSON.stringify([b, o])).toBe(false);
      expect(b.maxX).toBeLessThan(yardPlan.size / 2);
      expect(b.minX).toBeGreaterThan(yardPlan.spawn.x + PATH_CLEAR.halfWidth);
      expect(yardPlan.spawn.z - b.maxZ).toBeGreaterThan(SPAWN_CLEAR);
    }
    for (const p of GROUND_SCATTER) expect(overlap({ minX: p.x, maxX: p.x, minZ: p.z, maxZ: p.z }, full.boxes[0]!)).toBe(false);
  });
  it("S110-AC1: the hero stops at the library, within the plate's reach, from every side; past 2 m the plate is gone", () => {
    const { x, z, w, d } = yardPlan.library;
    const all = knockables([], [MARKET, LIBRARY]);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const m = newMover(x + dx * 5, z + dz * 5);
      for (let i = 0; i < 240; i += 1) advanceMover(m, -dx, -dz, 1 / 60, full.boxes);
      expect(nearestKnockable(m, all), `from ${dx},${dz}`).toBe(LIBRARY);
      expect(nearestKnockable({ x: x + dx * (w / 2 + 1.99), z: z + dz * (d / 2 + 1.99) }, all)?.name).toBe("Library");
      expect(nearestKnockable({ x: x + dx * (w / 2 + 2.01), z: z + dz * (d / 2 + 2.01) }, all)).toBeNull();
    }
    expect(nearestKnockable(yardPlan.market, all)).toBe(MARKET);
  });
  it("S110-AC1: the panel is open only after a press, and walking away or up to the marketplace closes it", () => {
    expect(looksIn("library", LIBRARY)).toBe("library");
    for (const [asked, near] of [[null, LIBRARY], ["library", null], ["library", MARKET], ["market", LIBRARY]] as const) expect(looksIn(asked, near)).toBeNull();
  });
  it("S110-AC2: under 1,800 triangles at its fullest, and joined with the marketplace it stays one solid piece and one of mist", () => {
    for (const s of [full, libraryShape(many(32, "not_read"), yardSpots.library)!, libraryShape({ kind: "failed" }, yardSpots.library)!]) expect(triangles(s)).toBeLessThan(1800);
    const hall = marketShape({ kind: "failed" }, yardSpots)!;
    const both = joinShapes([hall, full])!;
    expect(both.solid).toHaveLength(hall.solid.length + full.solid.length);
    expect(both.boxes).toEqual([...hall.boxes, ...full.boxes]);
    expect(mistPieces(both)!.getIndex()!.count).toBe(mistPieces(hall)!.getIndex()!.count + mistPieces(full)!.getIndex()!.count);
    expect(mistPieces({ mist: [] })).toBeNull();
  });
});

describe("the bookcase a quarter turned", () => {
  const home = { ...yardSpots.library, quarter: 1 as const };
  const straight = libraryShape(many(32, "read", true), yardSpots.library)!;
  const turned = libraryShape(many(32, "read", true), home)!;
  const { x, z, w, d } = yardSpots.library;

  it("S319-AC7: facing east, its ground is square-on with the sides swapped", () => {
    expect(footprintOf(home)).toEqual({ x, z, w: d, d: w });
    expect(turned.boxes).toEqual([boxOf({ x, z, w: d, d: w })]);
    expect(townThings({ ...yardSpots, library: home }).library).toMatchObject({ x, z, w: d, d: w });
  });
  it("S319-AC7: every part, veil and book turns with it, and the counts stay", () => {
    expect(turned.counts).toEqual(straight.counts);
    // A quarter turn about its middle: what was south of it is east, what was east is north.
    turned.solid.forEach((p, i) => {
      const was = straight.solid[i]!;
      expect(p.at).toEqual([expect.closeTo(x + (was.at[2] - z), 9), was.at[1], expect.closeTo(z - (was.at[0] - x), 9)]);
      expect(p.turn).toBe(Math.PI / 2);
    });
    turned.veils!.forEach((v, i) => expect([v.x, v.z, v.turn]).toEqual([expect.closeTo(x + (straight.veils![i]!.z - z), 9), expect.closeTo(z - (straight.veils![i]!.x - x), 9), Math.PI / 2]));
    expect(straight.solid.every((p) => p.turn === undefined)).toBe(true);
  });
});
