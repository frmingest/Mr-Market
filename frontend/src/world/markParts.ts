// The raven and the returns ring as data (S112-AC5, plan decisions 9 and 10). Pure, no three. Metres, yard axes.
// The server judges; this only picks a shape for its word. Water lies wide for strong and narrow for mixed; thin is a
// dry ditch with a raised rim; unknown is four marker posts; a bank or a fund has nothing. They differ by shape, never
// by colour alone. The rings are square, as the keeps are: round ones would hide under a plinth's corners, and a
// square costs 8 triangles. Nothing is solid, and no face is made that nobody can see.
import type { MarksLoad, TowerMark } from "../api/marks";
import type { ColourToken } from "../engine/look/gameTokens";
import type { PlacedTower } from "./towerLayout";
import { BAND, crownLean, MERLON } from "./towerShape";

export type RingKind = "wide" | "narrow" | "ditch" | "posts" | "none";
export type Point = readonly [number, number, number];

export interface Mark {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly ring: RingKind;
  /** Where the raven stands, or null: no report published in the last 30 days, or none known. */
  readonly raven: Point | null;
}

/** One four-cornered face, seen from the side its corners run anticlockwise. `inner` paints the first two corners. */
export interface Face {
  readonly points: readonly [Point, Point, Point, Point];
  readonly colour: ColourToken;
  readonly inner?: ColourToken;
}

/** Half widths from the tower's centre, all under half the 2.8 m pitch, so no two touch. Wide is 33 cm of water inside
 * a pale bank of 10 cm; narrow is 12 cm of water with no bank, so the two differ at a glance. */
export const RING = { wide: [0.93, 1.26], narrow: [1.15, 1.27] } as const;
export const WIDE_BANK = [1.26, 1.36] as const;
export const DITCH = [0.95, 1.32] as const;
/** How far over the ground the water and the ditch's floor lie: under the hero's soft shadow, over the grass. */
export const LIFT = 0.012;
/** The ditch's two banks: across, and how high. */
export const BANK = { width: 0.1, inner: 0.07, outer: 0.1 } as const;
export const POSTS = { out: 1.06, side: 0.22, height: 0.75 } as const;
/** The broken line that ties two posts to their own tower: one low dash before the door and one behind. None on the
 * aisle sides, where the neighbour is, so the four never close into a ring. */
export const DASH = { length: 0.9, width: 0.1 } as const;

export function ringKind(mark: TowerMark | undefined): RingKind {
  switch (mark?.returns.tier) {
    case "strong":
      return "wide";
    case "mixed":
      return "narrow";
    case "thin":
      return "ditch";
    case "not_applicable":
      return "none";
    default:
      return "posts";
  }
}

/** The raven's feet: on the south-west battlement, or that corner of a top with none. The flag's pole is at the
 * middle, and the scaffold's pole and the cloud are clear of it. */
function ravenSpot(t: PlacedTower): Point {
  const corner = (BAND.side - MERLON.side) / 2;
  // An unread wall's loose planks lie on its top, 2 cm in the metre thick.
  if (!t.wallKnown) return [t.x - corner, t.height * 1.02, t.z + corner];
  if (t.look !== "wallRotted") return [t.x - corner, t.height, t.z + corner];
  // The broken crown leans (S308): the bird stands level on the higher edge of its leaning merlon.
  const lean = crownLean("broken");
  const bottom = t.height - MERLON.height - BAND.height;
  const c = Math.cos(lean.angle);
  const s = Math.sin(lean.angle);
  const top = BAND.height + MERLON.height;
  const x = -corner * c + top * s + lean.dx;
  const y = top * c + (corner + MERLON.side / 2) * s + lean.dy;
  return [t.x + x, bottom + y, t.z + corner];
}

/** One mark for each drawn tower. Until the marks are read, and when they fail: posts, and no raven (S112-AC9). */
export function towerMarks(placed: readonly PlacedTower[], load: MarksLoad): readonly Mark[] {
  const by = new Map(load.kind === "ready" ? load.marks.towers.map((t) => [t.id, t]) : []);
  return placed.map((t) => {
    const mark = by.get(t.id);
    return { id: t.id, x: t.x, z: t.z, ring: ringKind(mark), raven: mark?.report?.new === true ? ravenSpot(t) : null };
  });
}

/** The four sides of a square ring between two half widths, each a flat or sloping face; `inner` and `outer` heights. */
function squareBand(x: number, z: number, from: number, to: number, yFrom: number, yTo: number, colour: ColourToken, inner?: ColourToken): Face[] {
  const corners = [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const; // anticlockwise seen from above
  return corners.map(([ax, az], i): Face => {
    const [bx, bz] = corners[(i + 1) % 4]!;
    return {
      points: [
        [x + bx * from, yFrom, z + bz * from],
        [x + ax * from, yFrom, z + az * from],
        [x + ax * to, yTo, z + az * to],
        [x + bx * to, yTo, z + bz * to],
      ],
      colour,
      inner,
    };
  });
}

/** A flat dash along x, facing up. */
function dash(x: number, z: number): Face {
  const [w, d] = [DASH.length / 2, DASH.width / 2];
  return { points: [[x - w, LIFT, z - d], [x - w, LIFT, z + d], [x + w, LIFT, z + d], [x + w, LIFT, z - d]], colour: "markPost" };
}

/** A bank of the ditch: two slopes to a ridge, between `from` and `from` plus the bank's width. */
function bank(x: number, z: number, from: number, height: number): Face[] {
  const ridge = from + BANK.width / 2;
  return [...squareBand(x, z, from, ridge, LIFT, height, "ditchBank"), ...squareBand(x, z, ridge, from + BANK.width, height, LIFT, "ditchBank")];
}

/** A box's five faces that can be seen (no underside), turned `turn` radians about its own centre. */
function box(size: Point, centre: Point, colour: ColourToken, turn: { about: "x" | "z"; by: number } | null = null): Face[] {
  const [w, h, d] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const at = (sx: number, sy: number, sz: number): Point => {
    let [px, py, pz] = [sx * w, sy * h, sz * d];
    if (turn) {
      const c = Math.cos(turn.by);
      const s = Math.sin(turn.by);
      if (turn.about === "z") [px, py] = [px * c - py * s, px * s + py * c];
      else [py, pz] = [py * c - pz * s, py * s + pz * c];
    }
    return [centre[0] + px, centre[1] + py, centre[2] + pz];
  };
  const face = (a: Point, b: Point, c: Point, e: Point): Face => ({ points: [a, b, c, e], colour });
  return [
    face(at(-1, 1, -1), at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1)), // top
    face(at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)), // south
    face(at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1)), // north
    face(at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1)), // east
    face(at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1)), // west
  ];
}

/** A flat piece seen from both sides: a wing, the tail, a leg. */
function sheet(points: Face["points"], colour: ColourToken): Face[] {
  const [a, b, c, e] = points;
  return [
    { points, colour },
    { points: [e, c, b, a], colour },
  ];
}

/** The raven, in profile to the south, where the hero comes from: it looks west on two legs, breast up, a pale beak and
 * eye, the tail down toward the middle of the top and both wings raised, so it never reads as part of the stone. `at`
 * is where it stands. */
function raven([x, y, z]: Point): Face[] {
  const p = (dx: number, dy: number, dz: number): Point => [x + dx, y + dy, z + dz];
  const leg = (dx: number) => sheet([p(dx - 0.02, 0, 0.04), p(dx + 0.02, 0, 0.04), p(dx + 0.02, 0.17, 0.04), p(dx - 0.02, 0.17, 0.04)], "ravenBlack");
  const wing = (s: 1 | -1) => sheet([p(-0.13, 0.36, s * 0.11), p(0.14, 0.27, s * 0.11), p(0.42, 0.68, s * 0.17), p(0.16, 0.6, s * 0.17)], "ravenBlack");
  return [
    ...leg(-0.05),
    ...leg(0.08),
    ...box([0.38, 0.2, 0.2], p(0, 0.25, 0), "ravenBlack", { about: "z", by: -0.45 }), // body
    ...box([0.19, 0.18, 0.17], p(-0.2, 0.47, 0), "ravenBlack"), // head
    ...box([0.18, 0.07, 0.07], p(-0.37, 0.46, 0), "ravenBeak"),
    ...sheet([p(-0.26, 0.49, 0.087), p(-0.22, 0.49, 0.087), p(-0.22, 0.53, 0.087), p(-0.26, 0.53, 0.087)], "ravenBeak"), // eye
    ...sheet([p(0.12, 0.22, -0.08), p(0.12, 0.22, 0.08), p(0.44, 0.07, 0.1), p(0.44, 0.07, -0.1)], "ravenBlack"), // tail
    ...wing(1),
    ...wing(-1),
  ];
}

function ring({ ring: kind, x, z }: Mark): Face[] {
  switch (kind) {
    case "wide":
      return [...squareBand(x, z, ...RING.wide, LIFT, LIFT, "water", "waterDeep"), ...squareBand(x, z, ...WIDE_BANK, LIFT, LIFT, "waterBank")];
    case "narrow":
      return squareBand(x, z, ...RING.narrow, LIFT, LIFT, "water", "waterDeep");
    case "ditch": {
      const [from, to] = DITCH;
      return [...squareBand(x, z, from, to, LIFT, LIFT, "ditchBed"), ...bank(x, z, from, BANK.inner), ...bank(x, z, to - BANK.width, BANK.outer)];
    }
    case "posts":
      return [-POSTS.out, POSTS.out].flatMap((dx) =>
        [-POSTS.out, POSTS.out].flatMap((dz) => box([POSTS.side, POSTS.height, POSTS.side], [x + dx, POSTS.height / 2, z + dz], "markPost")),
      ).concat([-POSTS.out, POSTS.out].map((dz) => dash(x, z + dz)));
    case "none":
      return [];
  }
}

export function markFaces(mark: Mark): Face[] {
  return mark.raven ? [...ring(mark), ...raven(mark.raven)] : ring(mark);
}

/** Two triangles to a face. */
export const triangles = (marks: readonly Mark[]): number => marks.reduce((n, m) => n + 2 * markFaces(m).length, 0);

/** Ravens and rings drawn, for the test hook; null while there is no tower. Counts, never a word. */
export function markCounts(marks: readonly Mark[]): { ravens: number; wide: number; narrow: number; ditch: number; posts: number } | null {
  if (marks.length === 0) return null;
  const of = (kind: RingKind) => marks.filter((m) => m.ring === kind).length;
  return { ravens: marks.filter((m) => m.raven !== null).length, wide: of("wide"), narrow: of("narrow"), ditch: of("ditch"), posts: of("posts") };
}
