// The library as plain parts: one tall bookcase under a roof, a place for each company held (S110-AC2, plan decision 7).
// Pure, no three. Metres. A place says one thing: a book when a yearly report is read, mist in the gap when none is,
// and mist over the book when its newest year is too old. Every book is the same, whatever its figures say.
import type { Place } from "../api/library";
import { boxOf, footprintOf, type LibrarySpot, type QuarterTurn } from "../engine/place/townSpots";
import type { BuildingShape, Part, Veil } from "./marketParts";

export type LibraryLoad =
  /** Not the real town, or no town yet: nothing is asked for and no library stands (S110-AC8). */
  | { readonly kind: "off" }
  | { readonly kind: "unread" }
  | { readonly kind: "failed" }
  | { readonly kind: "ready"; readonly companies: readonly Place[] };

export interface LibraryShape extends BuildingShape {
  readonly counts: { readonly places: number; readonly books: number };
}

const FLOOR = 0.16;
/** The bookcase: rows from the top down, read as a page is. */
export const SHELF = { perRow: 8, rows: 4, pitch: 0.52, rowHeight: 0.6, board: 0.06, foot: 0.3 } as const;
export const SHELF_PLACES = SHELF.perRow * SHELF.rows;
/** The bookcase's open face, facing south; the floor and roof reach past it. */
const frontOf = ({ z, d }: LibrarySpot): number => z + d / 2 - 0.45;
const CASE = { w: SHELF.perRow * SHELF.pitch, d: 0.5, h: SHELF.rows * SHELF.rowHeight } as const;
const BOTTOM = FLOOR + SHELF.foot;

/** cos and sin of each quarter turn, exact. */
const QUARTERS: Readonly<Record<QuarterTurn, readonly [number, number]>> = { 0: [1, 0], 1: [0, 1], 2: [-1, 0], 3: [0, -1] };

/** A point of the bookcase as built facing south, after its turn about its own middle. */
function turnedPoint({ x, z, quarter }: LibrarySpot, px: number, pz: number): [number, number] {
  const [c, s] = QUARTERS[quarter];
  return [x + (px - x) * c + (pz - z) * s, z - (px - x) * s + (pz - z) * c];
}

function turnedParts(home: LibrarySpot, parts: Part[]): Part[] {
  if (home.quarter === 0) return parts;
  return parts.map((p) => {
    const [x, z] = turnedPoint(home, p.at[0], p.at[2]);
    return { ...p, at: [x, p.at[1], z] as const, turn: (home.quarter * Math.PI) / 2 };
  });
}

function turnedVeils(home: LibrarySpot, veils: readonly Veil[]): readonly Veil[] {
  if (home.quarter === 0) return veils;
  return veils.map((v) => {
    const [x, z] = turnedPoint(home, v.x, v.z);
    return { ...v, x, z, turn: (home.quarter * Math.PI) / 2 };
  });
}

/** The building with its shelves bare, as built facing south: libraryShape turns it. */
export function houseParts(home: LibrarySpot): Part[] {
  const { x, z, w, d } = home;
  const FRONT = frontOf(home);
  const top = BOTTOM + CASE.h;
  const back = z - d / 2;
  const parts: Part[] = [
    { size: [w, FLOOR, d], at: [x, 0, z], colour: "towerPlinth" },
    { size: [w - 0.3, top - FLOOR, FRONT - CASE.d - back], at: [x, FLOOR, (back + FRONT - CASE.d) / 2], colour: "yardStone" },
    { size: [CASE.w, CASE.h, 0.06], at: [x, BOTTOM, FRONT - CASE.d + 0.03], colour: "towerDoor" }, // dark behind the books
    { size: [CASE.w, SHELF.foot, CASE.d], at: [x, FLOOR, FRONT - CASE.d / 2], colour: "cartWood" },
  ];
  for (let r = 0; r <= SHELF.rows; r += 1) {
    parts.push({ size: [CASE.w, SHELF.board, CASE.d], at: [x, BOTTOM + r * SHELF.rowHeight - SHELF.board / 2, FRONT - CASE.d / 2], colour: "cartWood" });
  }
  for (const s of [-1, 1]) {
    parts.push({ size: [0.2, top - FLOOR, CASE.d + 0.06], at: [x + s * (CASE.w / 2 + 0.1), FLOOR, FRONT - CASE.d / 2 + 0.03], colour: "cartWood" });
  }
  // A shed roof, high at the front so the top shelf stays in sight.
  const run = d + 0.1;
  const rise = 0.55;
  parts.push({ size: [w + 0.3, 0.14, Math.hypot(run, rise)], at: [x, top + 0.02, z - 0.05], colour: "libraryRoof", tilt: -Math.atan2(rise, run) });
  parts.push({ size: [w - 0.3, 0.3, 0.12], at: [x, top, FRONT - 0.06], colour: "cartWood" });
  // The sign on the roof's front edge: an open book.
  const edge = z + run / 2 - 0.02;
  parts.push({ size: [1.06, 0.42, 0.04], at: [x, top + 0.24, edge], colour: "bookCloth" });
  for (const s of [-1, 1]) parts.push({ size: [0.46, 0.34, 0.04], at: [x + s * 0.25, top + 0.28, edge + 0.03], colour: "marketCream" });
  return parts;
}

export interface PlacedBook {
  readonly id: string;
  readonly book: boolean;
  readonly old: boolean;
  readonly x: number;
  /** The top of the board it stands on. */
  readonly y: number;
}

/** One place per company in the answer's order (by name), the top shelf first, west to east. Past 32 there is no place. */
export function placeBooks(companies: readonly Place[], home: LibrarySpot): readonly PlacedBook[] {
  return companies.slice(0, SHELF_PLACES).map((c, i) => ({
    id: c.id,
    book: c.state === "read",
    old: c.state === "read" && c.too_old,
    x: Math.round((home.x + (0.5 + (i % SHELF.perRow) - SHELF.perRow / 2) * SHELF.pitch) * 1000) / 1000,
    y: BOTTOM + (SHELF.rows - 1 - Math.floor(i / SHELF.perRow)) * SHELF.rowHeight + SHELF.board / 2,
  }));
}

/** One book, spine out, with a cream label. The same for every company read. */
export function bookParts(p: PlacedBook, home: LibrarySpot): Part[] {
  const FRONT = frontOf(home);
  return [
    { size: [0.3, 0.45, 0.32], at: [p.x, p.y, FRONT - 0.2], colour: "bookCloth" },
    { size: [0.2, 0.13, 0.02], at: [p.x, p.y + 0.24, FRONT - 0.035], colour: "marketCream" },
  ];
}

/** Mist in a gap, or over a book whose newest year is too old. */
export function placeVeil(p: PlacedBook, home: LibrarySpot): Veil {
  return { x: p.x, y: p.y + 0.25, z: frontOf(home) + (p.book ? 0.02 : -0.18), w: 0.7, h: 0.5 };
}

/** Mist over the whole bookcase while it is not known what is read. */
const allVeils = (home: LibrarySpot): readonly Veil[] =>
  [-1, 0, 1].flatMap((i) => [0.28, 0.72].map((up) => ({ x: home.x + (i * CASE.w) / 3, y: BOTTOM + CASE.h * up, z: frontOf(home) + 0.03, w: 2.6, h: 2.1 })));

/** The library for what is known, or null where there is none (S110-AC8). No answer: bare shelves in mist, no book. */
export function libraryShape(library: LibraryLoad, home: LibrarySpot): LibraryShape | null {
  if (library.kind === "off") return null;
  const placed = library.kind === "ready" ? placeBooks(library.companies, home) : [];
  return {
    solid: turnedParts(home, [...houseParts(home), ...placed.filter((p) => p.book).flatMap((p) => bookParts(p, home))]),
    mist: [],
    veils: turnedVeils(home, library.kind === "ready" ? placed.filter((p) => !p.book || p.old).map((p) => placeVeil(p, home)) : allVeils(home)),
    boxes: [boxOf(footprintOf(home))],
    counts: { places: placed.length, books: placed.filter((p) => p.book).length },
  };
}

/** The yard's buildings as one shape, so they share one solid piece and one of mist. */
export function joinShapes(shapes: ReadonlyArray<BuildingShape | null>): BuildingShape | null {
  const standing = shapes.filter((s) => s !== null);
  if (standing.length === 0) return null;
  return {
    solid: standing.flatMap((s) => s.solid),
    mist: standing.flatMap((s) => s.mist),
    veils: standing.flatMap((s) => s.veils ?? []),
    boxes: standing.flatMap((s) => s.boxes),
  };
}
