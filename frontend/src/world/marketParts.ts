// The marketplace hall and its stalls as plain parts (S109-AC7, plan decisions 10 and 11). Pure, no three. Metres.
// A stall says one thing: a board when the company has a fresh price, mist when it has none. Its place is its turn in
// the name order; nothing in its shape, size or colour says what the price is.
import type { ColourToken } from "../engine/look/gameTokens";
import type { Box } from "../engine/move/mover";
import { boxOf, type FootSpot, type StallRows, type TownSpots } from "../engine/place/townSpots";
import { type MarketLoad, type Stall, stallsOf } from "./marketLogic";
import type { Puff } from "./towerShape";

/** A box standing with its bottom centre at `at`; `tilt` turns it about its own centre's east-west line and `turn` then
 * about its upright, radians. */
export interface Part {
  readonly size: readonly [w: number, h: number, d: number];
  readonly at: readonly [x: number, y: number, z: number];
  readonly colour: ColourToken;
  readonly tilt?: number;
  readonly turn?: number;
  /** Turned round the upright instead of boxed (S111, the bell): `sides` faces, the top `top` times as wide as `size`'s w. */
  readonly round?: { readonly sides: number; readonly top: number };
}

/** A thin veil of mist facing south, clear at its rim: `w` by `h` about its centre. Eight triangles, where a puff has 42. */
export interface Veil {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
  readonly h: number;
  /** Radians about the upright, from facing south. */
  readonly turn?: number;
}

/** What the yard draws and walks round for its buildings. */
export interface BuildingShape {
  readonly solid: readonly Part[];
  readonly mist: readonly Puff[];
  readonly veils?: readonly Veil[];
  readonly boxes: readonly Box[];
}
export interface MarketShape extends BuildingShape {
  readonly counts: { readonly stalls: number; readonly boards: number };
}

/** Twelve in every town: two rows of six. */
export const STALL_PLACES = 12;

const footprint = (x: number, z: number, w: number, d: number): Box => boxOf({ x, z, w, d });

/** A striped cloth of `n` strips, sloping from (z0, y0) to (z1, y1) across the width `w`, centred on x. */
function cloth(x: number, w: number, n: number, z0: number, y0: number, z1: number, y1: number): Part[] {
  const run = z1 - z0;
  const rise = y1 - y0;
  const length = Math.hypot(run, rise);
  const strip = w / n;
  return Array.from({ length: n }, (_, i) => ({
    size: [strip, 0.07, length],
    at: [x - w / 2 + strip * (i + 0.5), (y0 + y1) / 2 - 0.035, (z0 + z1) / 2],
    colour: i % 2 === 0 ? "marketCloth" : "marketCream",
    tilt: -Math.atan2(rise, run),
  }));
}

/** The hall: an open timber hall on a stone floor, under one big striped roof with a small lantern on the ridge. */
export function hallParts({ x, z, w, d }: FootSpot): Part[] {
  const floor = 0.16;
  const eave = 2;
  const ridge = 2.85; // low, so the towers behind it stay in sight
  const over = 0.3;
  const parts: Part[] = [{ size: [w, floor, d], at: [x, 0, z], colour: "towerPlinth" }];
  // Posts at the corners and one more at the back, so the way in stays open.
  for (const [dx, s] of [[-w / 2 + 0.2, -1], [w / 2 - 0.2, -1], [-w / 2 + 0.2, 1], [w / 2 - 0.2, 1], [0, -1]] as const) {
    parts.push({ size: [0.2, eave - floor, 0.2], at: [x + dx, floor, z + s * (d / 2 - 0.2)], colour: "cartWood" });
  }
  // Beams under the eaves, and the tie across each open end.
  for (const s of [-1, 1]) {
    parts.push({ size: [w, 0.18, 0.2], at: [x, eave - 0.18, z + s * (d / 2 - 0.2)], colour: "cartWood" });
    parts.push({ size: [0.16, 0.18, d], at: [x + s * (w / 2 - 0.2), eave - 0.18, z], colour: "cartWood" });
    parts.push({ size: [0.14, ridge - eave, 0.14], at: [x + s * (w / 2 - 0.2), eave, z], colour: "cartWood" });
  }
  const reach = d / 2 + over;
  parts.push(...cloth(x, w + 2 * over, 9, z, ridge, z + reach, eave - 0.05), ...cloth(x, w + 2 * over, 9, z - reach, eave - 0.05, z, ridge));
  // The lantern: a slatted box with its own little roof.
  parts.push({ size: [0.5, 0.32, 0.5], at: [x, ridge - 0.1, z], colour: "cartWood" });
  parts.push({ size: [0.7, 0.1, 0.7], at: [x, ridge + 0.22, z], colour: "marketCloth" });
  parts.push({ size: [0.36, 0.1, 0.36], at: [x, ridge + 0.32, z], colour: "marketCloth" });
  // Two counters with baskets, seen from the path, and a bare slate hung over the way in.
  for (const s of [-1, 1]) {
    parts.push({ size: [1.4, 0.75, 0.6], at: [x + s * 1.15, floor, z + 0.7], colour: "scaffold" });
    parts.push({ size: [1.5, 0.08, 0.7], at: [x + s * 1.15, floor + 0.75, z + 0.7], colour: "cartWood" });
    for (const dx of [-0.42, 0, 0.42]) parts.push({ size: [0.34, 0.2, 0.42], at: [x + s * 1.15 + dx, floor + 0.83, z + 0.7], colour: "groundPath" });
  }
  parts.push({ size: [1.3, 0.46, 0.08], at: [x, eave - 0.62, z + d / 2 - 0.06], colour: "cartWood" });
  parts.push({ size: [1.18, 0.34, 0.04], at: [x, eave - 0.56, z + d / 2], colour: "slate" });
  return parts;
}

export interface PlacedStall extends Stall {
  readonly x: number;
  readonly z: number;
}

/** Where each stall stands: the south row first, from the hall's end westward. Past twelve there is no place. */
export function placeStalls(stalls: readonly Stall[], rows: StallRows): readonly PlacedStall[] {
  return stalls.slice(0, STALL_PLACES).map((s, i) => ({
    ...s,
    x: Math.round((rows.first + rows.step * (i % rows.perRow)) * 1000) / 1000,
    z: rows.rows[Math.floor(i / rows.perRow)]!,
  }));
}

/** One stall: a counter, four posts and a striped awning; then the board, or nothing more. */
export function stallParts(s: PlacedStall, { w, d }: StallRows): Part[] {
  const front = s.z + d / 2;
  const back = s.z - d / 2;
  const parts: Part[] = [
    { size: [w - 0.06, 0.7, 0.42], at: [s.x, 0, front - 0.25], colour: "scaffold" },
    { size: [w, 0.07, 0.5], at: [s.x, 0.7, front - 0.25], colour: "cartWood" },
  ];
  for (const side of [-1, 1]) {
    parts.push({ size: [0.07, 1.62, 0.07], at: [s.x + side * (w / 2 - 0.05), 0, front - 0.04], colour: "cartWood" });
    parts.push({ size: [0.07, 1.85, 0.07], at: [s.x + side * (w / 2 - 0.05), 0, back + 0.04], colour: "cartWood" });
  }
  parts.push(...cloth(s.x, w + 0.1, 5, back - 0.05, 1.95, front - 0.02, 1.62));
  if (s.board) {
    parts.push({ size: [0.72, 0.5, 0.05], at: [s.x, 0.77, front - 0.16], colour: "cartWood" });
    parts.push({ size: [0.62, 0.4, 0.03], at: [s.x, 0.82, front - 0.125], colour: "slate" });
  }
  return parts;
}

/** Mist on a stall's counter, where its board would stand. */
export function stallMist(s: PlacedStall, rows: StallRows): Puff[] {
  const z = s.z + rows.d / 2 - 0.12;
  return [
    { x: s.x - 0.26, y: 1.02, z, r: 0.34 },
    { x: s.x + 0.26, y: 1.06, z, r: 0.34 },
  ];
}

/** Mist in the hall's open front while its stalls are not known. */
const hallMist = (hall: FootSpot): readonly Puff[] => [-1.6, -0.8, 0, 0.8, 1.6].map((dx, i) => ({ x: hall.x + dx, y: 0.6 + (i % 2) * 0.35, z: hall.z + hall.d / 2 - 0.1, r: 0.62 }));

/** One walk box per row, from its first stall to its last: the gaps between stalls are too narrow to stand in. */
function rowBoxes(placed: readonly PlacedStall[], rows: StallRows): Box[] {
  return rows.rows.flatMap((z) => {
    const row = placed.filter((s) => s.z === z);
    if (row.length === 0) return [];
    const b = row.map((s) => footprint(s.x, z, rows.w, rows.d));
    return [{ minX: Math.min(...b.map((r) => r.minX)), maxX: Math.max(...b.map((r) => r.maxX)), minZ: b[0]!.minZ, maxZ: b[0]!.maxZ }];
  });
}

/** The marketplace for what is known, or null where there is none (S109-AC12). No answer: the hall in mist, no stall. */
export function marketShape(market: MarketLoad, at: Pick<TownSpots, "market" | "stalls">): MarketShape | null {
  if (market.kind === "off") return null;
  const { market: hall, stalls: rows } = at;
  const placed = placeStalls(stallsOf(market), rows);
  return {
    solid: [...hallParts(hall), ...placed.flatMap((s) => stallParts(s, rows))],
    mist: market.kind === "ready" ? placed.filter((s) => !s.board).flatMap((s) => stallMist(s, rows)) : hallMist(hall),
    boxes: [boxOf(hall), ...rowBoxes(placed, rows)],
    counts: { stalls: placed.length, boards: placed.filter((s) => s.board).length },
  };
}
