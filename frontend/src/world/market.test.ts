// The marketplace in the yard: which stalls stand, what each says, where they are and what they cost (S109-AC7, AC10).
import { describe, expect, it } from "vitest";
import { fetchMarket, type Followed } from "../api/market";
import { newMover, advanceMover, MOVER_RADIUS, type Box } from "../engine/move/mover";
import { dressingBoxes, GROUND_SCATTER, PATH_CLEAR, SPAWN_CLEAR } from "../places/practice-yard/dressing";
import { yardPlan, yardSpots } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { knockables, nearestKnockable, townThings } from "./knockables";
import { FAILED, hasMarket, listOf, OFF, stallsOf, UNREAD, withFollowed, withoutFollowed, type MarketLoad } from "./marketLogic";
import { marketShape, STALL_PLACES, stallParts, placeStalls } from "./marketParts";
import { REACH } from "./nearestTower";
import { towerLayout } from "./towerLayout";
import { looksIn } from "./useNear";
import type { WorldLoad } from "./worldLoad";
import { solidGeometry } from "./YardBuildings";

const { market: MARKET } = townThings(yardSpots);

const followed = (id: string, close: string | null, held = false): Followed => ({
  id,
  name: `Company ${id}`,
  symbol: `${id}.OL`,
  market: "Oslo",
  held,
  price: { amount: close, currency: close === null ? null : "NOK", as_of: null, source: null, reason: close === null ? "price is older than 10 days" : null },
});
const ready = (...f: Followed[]): MarketLoad => ({ kind: "ready", followed: f });
const many = (n: number, amount: string | null = "40") => ready(...Array.from({ length: n }, (_, i) => followed(`c${i}`, amount)));
const overlap = (a: Box, b: Box, gap = 0) => a.minX < b.maxX + gap && a.maxX > b.minX - gap && a.minZ < b.maxZ + gap && a.maxZ > b.minZ - gap;
const full = marketShape(many(12), yardSpots)!;

describe("the marketplace's stalls", () => {
  it("S109-AC7: one stall each, mist when no fresh price or no answer", () => {
    for (const n of [0, 1, 12]) expect(marketShape(many(n), yardSpots)!.counts).toEqual({ stalls: n, boards: n });
    const mixed = marketShape(ready(followed("a", "40"), followed("b", null), followed("c", "7")), yardSpots)!;
    expect(mixed.counts).toEqual({ stalls: 3, boards: 2 });
    const [, b] = placeStalls(stallsOf(ready(followed("a", "40"), followed("b", null))), yardSpots.stalls);
    expect(mixed.mist.length).toBeGreaterThan(0);
    for (const p of mixed.mist) expect(Math.abs(p.x - b!.x)).toBeLessThan(0.55); // only on the one with no fresh price
    expect(marketShape(many(3), yardSpots)!.mist).toEqual([]);
    for (const none of [UNREAD, FAILED]) {
      const s = marketShape(none, yardSpots)!;
      expect(s.counts).toEqual({ stalls: 0, boards: 0 });
      expect(s.mist.length).toBeGreaterThan(0);
      expect(s.solid).toEqual(marketShape(many(0), yardSpots)!.solid); // the hall alone
    }
  });
  it("S109-AC7: stalls stand in the answer's order, from the hall's end of the south row", () => {
    const placed = placeStalls(stallsOf(many(12)), yardSpots.stalls);
    expect(placed.map((s) => s.id)).toEqual(Array.from({ length: 12 }, (_, i) => `c${i}`));
    for (let i = 1; i < 6; i += 1) expect(placed[i]!.x).toBeLessThan(placed[i - 1]!.x);
    expect(new Set(placed.slice(0, 6).map((s) => s.z)).size).toBe(1);
    expect(placed[6]!.x).toBe(placed[0]!.x);
    expect(placed[6]!.z).toBeLessThan(placed[0]!.z);
    expect(STALL_PLACES).toBe(12);
  });
  it("S109-AC7: whatever the price, the stall is the same; only a missing one changes it", () => {
    const at = (amount: string | null) => stallParts(placeStalls(stallsOf(ready(followed("a", amount))), yardSpots.stalls)[0]!, yardSpots.stalls);
    expect(at("0.01")).toEqual(at("98765.4"));
    expect(at(null)).not.toEqual(at("40"));
  });
  it("S109-AC4, S109-AC6: a follow adds its stall in name order and a stop takes it away, without a reload", () => {
    const named = (id: string, name: string) => ({ ...followed(id, "40"), name });
    const two = ready(named("a", "Acorn"), named("c", "Cobble"));
    const three = withFollowed(two, named("b", "bramble"));
    expect(stallsOf(three).map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(stallsOf(withFollowed(three, named("d", "Dandy"))).map((s) => s.id)).toEqual(["a", "b", "c", "d"]);
    expect(stallsOf(withFollowed(three, named("b", "bramble")))).toHaveLength(3); // twice is once
    expect(stallsOf(withoutFollowed(three, "a")).map((s) => s.id)).toEqual(["b", "c"]);
    for (const m of [UNREAD, FAILED]) {
      expect(withFollowed(m, named("b", "b"))).toBe(m); // a list not read is never made up from one row
      expect(withoutFollowed(m, "b")).toBe(m);
    }
    expect([listOf(UNREAD), listOf(FAILED), listOf(ready())]).toEqual(["loading", "failed", []]);
  });
  it("S109-AC10: no stall for a held one", () => {
    const s = stallsOf(ready(followed("a", "40"), followed("b", "41", true), followed("c", null, true)));
    expect(s).toEqual([{ id: "a", board: true }]);
  });
  it("S109-AC12: only the real town has a marketplace", () => {
    const load = (mode: string) => ({ kind: "ready", world: { mode, towers: [], note: "" } }) as unknown as WorldLoad;
    expect(hasMarket(load("real"))).toBe(true);
    expect(hasMarket(load("sample"))).toBe(false);
    for (const kind of ["pending", "failed", "signedOut"]) expect(hasMarket({ kind } as WorldLoad)).toBe(false);
    expect(marketShape(OFF, yardSpots)).toBeNull();
    expect(knockables([])).toEqual([]);
  });
  it("S109-AC7: a bad or failed answer is a failure, never none followed", async () => {
    const give = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
    expect(await fetchMarket(give(200, { followed: [followed("a", "40")] }))).toEqual({ kind: "ok", followed: [followed("a", "40")] });
    for (const bad of [give(500, {}), give(200, {}), give(200, null), give(200, { followed: [{ id: 1 }] }), give(200, { followed: [{ ...followed("a", null), price: { amount: 40 } }] })]) {
      expect(await fetchMarket(bad)).toEqual({ kind: "failed" });
    }
    expect(await fetchMarket((async () => Promise.reject(new Error("offline"))) as typeof fetch)).toEqual({ kind: "failed" });
  });
});

describe("the marketplace's place", () => {
  it("S109-AC7: with twelve stalls it is clear of the walls, boxes, dressing, cart, path, spawn and 32 towers", () => {
    const h = yardPlan.size / 2;
    const c = yardPlan.cart;
    const cart = { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 };
    const towers = towerLayout(Array.from({ length: 32 }, (_, i) => ({ id: `t${i}`, size: { value: null }, wall: { value: "unsurveyed" } }))).boxes;
    const others = [...yardBoxes(yardPlan), ...dressingBoxes(), cart, ...towers];
    const ground = full.solid.map((p): Box => ({ minX: p.at[0] - p.size[0] / 2, maxX: p.at[0] + p.size[0] / 2, minZ: p.at[2] - p.size[2] / 2, maxZ: p.at[2] + p.size[2] / 2 }));
    for (const b of [...full.boxes, ...ground]) {
      expect(Math.max(-b.minX, b.maxX, -b.minZ, b.maxZ)).toBeLessThan(h);
      for (const o of others) expect(overlap(b, o), JSON.stringify([b, o])).toBe(false);
      expect(b.maxX).toBeLessThan(yardPlan.spawn.x - PATH_CLEAR.halfWidth);
      const { x, z } = yardPlan.spawn;
      expect(Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ))).toBeGreaterThan(SPAWN_CLEAR);
    }
    // The hero passes between the hall and the first stall, and between the rows.
    const [hall, south, north] = full.boxes;
    expect(hall!.minX - south!.maxX).toBeGreaterThan(2 * MOVER_RADIUS);
    expect(south!.minZ - north!.maxZ).toBeGreaterThan(2 * MOVER_RADIUS);
    for (const p of GROUND_SCATTER) for (const b of full.boxes) expect(overlap({ minX: p.x, maxX: p.x, minZ: p.z, maxZ: p.z }, b)).toBe(false);
  });
  it("S109-AC7: the hero stops at the hall, within the plate's reach, from every side", () => {
    const { x, z } = yardPlan.market;
    const all = knockables([], [MARKET]);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const m = newMover(x + dx * 5, z + dz * 5);
      for (let i = 0; i < 240; i += 1) advanceMover(m, -dx, -dz, 1 / 60, full.boxes);
      expect(nearestKnockable(m, all), `from ${dx},${dz}`).toBe(MARKET);
      expect(overlap({ minX: m.x, maxX: m.x, minZ: m.z, maxZ: m.z }, full.boxes[0]!)).toBe(false);
    }
  });
  it("S109-AC1: within 2 m of the hall the plate says Marketplace; past it, or in the practice town, nothing", () => {
    const { x, z, w, d } = yardPlan.market;
    const real = knockables([], [MARKET]);
    for (const [px, pz, ux, uz] of [[x + w / 2, z, 1, 0], [x - w / 2, z, -1, 0], [x, z + d / 2, 0, 1], [x, z - d / 2, 0, -1]] as const) {
      expect(nearestKnockable({ x: px + ux * 1.99, z: pz + uz * 1.99 }, real)?.name).toBe("Marketplace");
      expect(nearestKnockable({ x: px + ux * 2.01, z: pz + uz * 2.01 }, real)).toBeNull();
      expect(nearestKnockable({ x: px + ux, z: pz + uz }, knockables([]))).toBeNull();
    }
  });
  it("S109-AC1: the panel is open only after a press, and walking away or up to a tower closes it", () => {
    expect(looksIn("market", MARKET)).toBe("market");
    expect(looksIn(null, MARKET)).toBeNull();
    expect(looksIn("market", null)).toBeNull();
    expect(looksIn("market", { ...MARKET, kind: "tower" })).toBeNull();
  });
  it("S109-AC7: the plate names the nearest tower or building within reach, a tie to the tower", () => {
    const hallEdge = yardPlan.market.x + yardPlan.market.w / 2;
    const tower = { ...towerLayout([{ id: "pip", name: "Pip's Lemonade", size: { value: "small" }, wall: { value: "brick" } }]).placed[0]!, x: hallEdge + 3 + 0.8, z: yardPlan.market.z, side: 1.6 };
    const all = knockables([tower], [MARKET]);
    const at = (dx: number) => nearestKnockable({ x: hallEdge + dx, z: yardPlan.market.z }, all)?.id;
    expect(at(1)).toBe("market");
    expect(at(2)).toBe("pip");
    expect(at(1.5)).toBe("pip");
    expect(nearestKnockable({ x: hallEdge + REACH + 0.01, z: yardPlan.market.z }, knockables([], [MARKET]))).toBeNull();
    expect(nearestKnockable({ x: NaN, z: 0 }, all)).toBeNull();
  });
  it("S109-AC7: hall and stalls are one solid piece and one of mist, under 4,000 triangles together", () => {
    const worst = marketShape(many(12, null), yardSpots)!;
    const triangles = (s: typeof worst) => solidGeometry(s.solid)!.getAttribute("position").count / 3 + s.mist.length * 42;
    for (const s of [full, worst, marketShape(FAILED, yardSpots)!]) expect(triangles(s)).toBeLessThan(4000);
    expect(solidGeometry([])).toBeNull();
  });
});
